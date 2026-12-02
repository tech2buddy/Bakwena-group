/**
 * Entrance: a thin line of light opens into the programme, like an aperture.
 * Plays once per browser session; the inline script runs before first paint,
 * so returning visitors never see the overlay.
 */
export function Portal() {
  return (
    <>
      <script
        dangerouslySetInnerHTML={{
          __html:
            "try{if(sessionStorage.getItem('geyfsp-portal')||matchMedia('(prefers-reduced-motion: reduce)').matches){document.documentElement.classList.add('np')}else{sessionStorage.setItem('geyfsp-portal','1')}}catch(e){document.documentElement.classList.add('np')}",
        }}
      />
      <div className="portal" aria-hidden="true">
        <div className="word">GEYFSP · 2027</div>
        <div className="slit" />
      </div>
    </>
  );
}
