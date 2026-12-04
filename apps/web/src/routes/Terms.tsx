import { LegalPage } from '../layout/LegalPage';

export function Terms() {
  return (
    <LegalPage title="Términos y condiciones" updated="4 de diciembre de 2026">
      <p>Al usar Twinder aceptás estos términos. Son cortos, leelos.</p>

      <h2>Quién puede usarlo</h2>
      <ul>
        <li>Solo mayores de 18 años.</li>
        <li>Una persona, una cuenta. La cuenta es tuya: no se presta ni se vende.</li>
        <li>Tus fotos tienen que ser tuyas y mostrarte a vos.</li>
      </ul>

      <h2>Qué no se permite</h2>
      <ul>
        <li>Hacerte pasar por otra persona o usar fotos de otros.</li>
        <li>Acosar, amenazar o discriminar a nadie, acá o en los DMs de X después de un match.</li>
        <li>Desnudos, violencia o contenido de odio en las fotos o la bio.</li>
        <li>Spam, estafas, venta de cualquier cosa o automatizar swipes.</li>
      </ul>

      <h2>El tono</h2>
      <p>
        Twinder es satírico: te va a chicanear por cómo usás la app (si das like a todo, si tu bio está vacía, etc.).
        La sátira apunta siempre a comportamientos que podés cambiar, nunca a lo que sos. Si alguna vez sentís que una
        chicana cruzó esa línea, avisanos.
      </p>

      <h2>Moderación</h2>
      <p>
        Podemos ocultar fotos o suspender cuentas que no cumplan estos términos, sobre todo a partir de reportes. Si
        bloqueás o reportás a alguien, no se van a volver a ver.
      </p>

      <h2>El servicio</h2>
      <p>
        Twinder es gratis y se ofrece "tal cual": hacemos lo posible para que funcione bien, pero no garantizamos que
        esté siempre disponible ni que vayas a matchear. Lo que pase en los DMs de X es entre vos, la otra persona y
        las reglas de X.
      </p>

      <h2>Cambios</h2>
      <p>Si cambiamos estos términos, lo vamos a avisar en la app.</p>
    </LegalPage>
  );
}
