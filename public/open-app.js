// Copies of the app installed before it moved to /app/ still open the website's first page.
// This sends them on before the page is drawn. In a browser tab it does nothing.
if (navigator.standalone || matchMedia('(display-mode: standalone)').matches) location.replace('app/')
