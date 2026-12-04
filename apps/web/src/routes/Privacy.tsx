import { LegalPage } from '../layout/LegalPage';

export function Privacy() {
  return (
    <LegalPage title="Política de privacidad" updated="4 de diciembre de 2026">
      <p>
        Twinder es una app de citas para gente de X. Esta política explica qué datos usamos, para qué y qué podés hacer
        con ellos. La escribimos en criollo a propósito.
      </p>

      <h2>Qué datos tomamos de X</h2>
      <p>
        Cuando entrás con X recibimos tu id de X, tu @, tu nombre, tu foto de perfil y tu bio. No leemos tus tuits, tus
        seguidores ni tus DMs, y no publicamos nada en tu nombre.
      </p>

      <h2>Qué datos cargás vos</h2>
      <ul>
        <li>Fecha de nacimiento (para calcular tu edad y verificar que sos mayor de 18).</li>
        <li>Género, a quién buscás, bio y preferencias de distancia y edad.</li>
        <li>Tus fotos. Les borramos los metadatos (EXIF), que pueden incluir tu ubicación.</li>
        <li>
          Tu ubicación, <strong>aproximada</strong>: la redondeamos a ~1 km y guardamos la ciudad. Nunca guardamos tu
          ubicación exacta. También podés elegir tu ciudad a mano.
        </li>
      </ul>

      <h2>Selfie de verificación</h2>
      <p>
        La verificación es opcional. Una selfie es un <strong>dato biométrico</strong>, que la ley considera un dato
        sensible, así que solo la usamos si das tu consentimiento explícito. La comparamos con tus fotos de perfil a
        través de AWS Rekognition (Amazon Web Services) y la selfie <strong>se borra</strong> apenas termina la
        comparación: no la guardamos en ningún lado. Solo queda registrado el resultado (coincide, no coincide o no se
        encontró una cara), la fecha del intento y qué fotos de tu perfil coincidieron.
      </p>

      <h2>Moderación</h2>
      <p>
        Las fotos pasan por un sistema automático (AWS Rekognition) que detecta desnudos explícitos, violencia y
        símbolos de odio. No puntuamos el atractivo de nadie. Los reportes los revisa una persona del equipo, que puede
        ver el perfil reportado y ocultar fotos o suspender cuentas.
      </p>

      <h2>Qué ven los demás</h2>
      <ul>
        <li>En tu carta: nombre, edad, distancia aproximada, fotos, bio, la tilde en cada foto verificada y tu elo solo si lo hiciste público.</li>
        <li>Tu @ de X aparece recién cuando hay match.</li>
        <li>
          Tu historial de elo es anónimo: muestra el elo de quien te swipeó, nunca su identidad. Y nadie ve a quién
          swipeaste vos.
        </li>
      </ul>

      <h2>Lo que no hacemos</h2>
      <ul>
        <li>No vendemos ni compartimos tus datos con anunciantes.</li>
        <li>No usamos tus datos para nada que no sea hacer funcionar Twinder.</li>
      </ul>
      <p>
        Usamos proveedores para operar: hosting y base de datos (Railway), almacenamiento de fotos (servicio compatible
        con S3) y AWS Rekognition para la moderación y la verificación.
      </p>

      <h2>Tus derechos (Ley 25.326)</h2>
      <p>
        Según la Ley 25.326 de Protección de Datos Personales, podés pedir acceso, rectificación, actualización y
        supresión de tus datos. Mucho lo podés hacer desde tu perfil. Para borrar tu cuenta, hasta que exista el botón,
        escribinos por DM a la cuenta de X de Twinder y la borramos con todos tus datos. La Agencia de Acceso a la
        Información Pública es el órgano de control de esta ley y recibe denuncias por incumplimientos.
      </p>

      <h2>Mayoría de edad</h2>
      <p>Twinder es solo para mayores de 18. Si detectamos una cuenta de un menor, la borramos.</p>

      <h2>Cookies</h2>
      <p>
        Usamos una sola cookie, necesaria para mantener tu sesión. No usamos cookies de publicidad ni de seguimiento.
      </p>
    </LegalPage>
  );
}
