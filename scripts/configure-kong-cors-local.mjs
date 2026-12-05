import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as delay } from "node:timers/promises";

const projectId = process.argv[2] ?? "lt360-08b-local";
const action = process.argv[3] ?? "apply";
assert.ok(["lt360-08b-local", "lt360-preprod-local", "lt360-candidate-local"].includes(projectId), "Banc local LT360 inconnu.");
assert.ok(["apply", "restore"].includes(action), "Action attendue : apply ou restore.");

const host = process.env.DOCKER_HOST || execFileSync(
  "docker", ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"], { encoding: "utf8" },
).trim();
assert.ok(/^unix:\/\/.+\/docker\.sock$/.test(host), "Utiliser le socket Unix de Docker local.");
const env = { ...process.env, DOCKER_HOST: host };
delete env.DOCKER_CONTEXT;
const container = "supabase_kong_" + projectId;
const image = execFileSync("docker", ["inspect", "--format", "{{.Config.Image}}", container], {
  encoding: "utf8", env,
}).trim();
assert.equal(image, "public.ecr.aws/supabase/kong:2.8.1", "Version de Kong non vérifiée pour cette correction.");

const configure = String.raw`
set -eu
[ "$KONG_DATABASE" = off ]
[ "$KONG_DECLARATIVE_CONFIG" = /home/kong/kong.yml ]
umask 077
patched=$(mktemp)
multipart=$(mktemp)
trap 'rm -f "$patched" "$multipart"' EXIT
# Conserver les autres plugins, notamment la transformation des en-têtes Auth.
awk '
  /^  - name: / { functions = ($0 == "  - name: functions-v1") }
  functions && /^      - name: cors[[:space:]]*$/ { removed++; next }
  { print }
  END { if (removed != 1) exit 1 }
' "$KONG_DECLARATIVE_CONFIG" > "$patched" || {
  echo "Une seule occurrence CORS est attendue dans functions-v1." >&2
  exit 1
}

# Fichier et réponse de l’Admin API restent dans le conteneur.
# Seul le statut HTTP peut être retransmis par wget.
boundary="lt360-local-declarative-config"
{
  printf '%s\r\n' "--$boundary" 'Content-Disposition: form-data; name="config"' ''
  cat "$patched"
  printf '\r\n%s\r\n' "--$boundary--"
} > "$multipart"
status=$(wget -T 5 -S -O /dev/null --header "Content-Type: multipart/form-data; boundary=$boundary" \
  --post-file="$multipart" 'http://127.0.0.1:8001/config' 2>&1 |
  awk '/^[[:space:]]*HTTP\/[0-9]/ { status=$2 } END { print status }')
[ "$status" = 201 ] || { echo "Échec du chargement de Kong (HTTP $status)." >&2; exit 1; }
`;

const ports = execFileSync("docker", ["port", container, "8000/tcp"], { encoding: "utf8", env });
assert.ok(ports.split("\n").some((port) => port.endsWith(":55421")), "Le banc doit publier l’API locale sur le port 55421.");
execFileSync("docker", ["restart", container], { env, stdio: "ignore" });

async function waitForPreflight(status, originHeader) {
  const origin = "http://127.0.0.1:5173";
  for (let attempt = 0; attempt < 25; attempt++) {
    try {
      const response = await fetch("http://127.0.0.1:55421/functions/v1/tutor-chat", {
        method: "OPTIONS",
        headers: { Origin: origin, "Access-Control-Request-Method": "POST" },
        signal: AbortSignal.timeout(500),
        redirect: "error",
      });
      if (response.status === status && response.headers.get("access-control-allow-origin") === originHeader) return;
    } catch {
      // Le port peut être momentanément indisponible pendant le redémarrage.
    }
    await delay(200);
  }
  throw new Error("La politique CORS attendue n’a pas été observée après le chargement de Kong.");
}

await waitForPreflight(200, "*");
if (action === "apply") {
  execFileSync("docker", ["exec", "-i", container, "sh", "-s"], {
    input: configure, encoding: "utf8", env, stdio: ["pipe", "inherit", "inherit"],
  });
  await waitForPreflight(204, "http://127.0.0.1:5173");
}
console.log(action === "apply" ? "Correction CORS locale appliquée et vérifiée." : "Configuration Kong locale d’origine restaurée.");
