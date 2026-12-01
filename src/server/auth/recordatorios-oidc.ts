import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

const EMISOR = "https://token.actions.githubusercontent.com";
const clavesDeGitHub = createRemoteJWKSet(new URL("/.well-known/jwks", EMISOR));
const REPOSITORIO_ID = "1379271880";
const RAMA = "refs/heads/main";
const WORKFLOW = `seevsk/edu-control/.github/workflows/recordatorios-evaluaciones.yml@${RAMA}`;

export async function validarTokenRecordatorios(
  token: string,
  audiencia: string,
  obtenerClave: JWTVerifyGetKey = clavesDeGitHub,
) {
  try {
    const { payload } = await jwtVerify(token, obtenerClave, {
      issuer: EMISOR,
      audience: audiencia,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat"],
      maxTokenAge: "5 minutes",
    });

    return payload.repository_id === REPOSITORIO_ID &&
      payload.workflow_ref === WORKFLOW &&
      payload.ref === RAMA &&
      (payload.event_name === "schedule" || payload.event_name === "workflow_dispatch");
  } catch {
    return false;
  }
}
