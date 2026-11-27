// Classic-script entry point so older engines can explain why the application cannot start.
(function () {
  var entry = document.currentScript.getAttribute('data-app');
  function notice(heading, detail) {
    var main = document.querySelector('main');
    while (main.firstChild) main.removeChild(main.firstChild);
    var title = document.createElement('h1');
    title.textContent = heading;
    var message = document.createElement('p');
    message.textContent = detail;
    main.appendChild(title);
    main.appendChild(message);
  }
  // Command matching uses Object.hasOwn and temporary lesson storage uses structuredClone.
  if (typeof Object.hasOwn !== 'function' || typeof window.structuredClone !== 'function') {
    notice('Update your browser to open Talim Saathi',
      'Open this page in a current version of Firefox, Chrome, Edge or Safari to record lessons and save your place.');
    return;
  }
  function loadModule(url, onFailure) {
    var script = document.createElement('script');
    script.type = 'module';
    script.async = false;
    script.src = url;
    if (onFailure) script.onerror = onFailure;
    document.body.appendChild(script);
  }
  loadModule(entry, function () {
    notice('The studio could not open', 'Check your connection to the lesson server, then reload this page.');
  });
  loadModule('/ui-dist/studio.js');
}());
