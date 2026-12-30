/* global require */

(function () {
  const links = /###LINKS###/;
  const scripts = /###SCRIPTS###/;
  const styles = /###STYLES###/;

  // Scripts the browser runs are global: they are injected once per page. Other
  // types (e.g. JSON data) are read by the app, so every element gets its own.
  const executableType =
    /^(|module|importmap|(text|application)\/(java|ecma)script)$/i;
  const isExecutable = (script) =>
    executableType.test(script.attributes.type || '');

  function debug(msg) {
    console.debug('[ember-embedded-snippet] %s', msg);
  }

  function injectScript(script, head, host) {
    return new Promise((resolve, reject) => {
      let scriptTag = document.createElement('script');
      let hasSrc = false;
      for (let [name, value] of Object.entries(script.attributes)) {
        if (name === 'src') {
          value = prependHostIfRequired(value, host);
          hasSrc = true;
          scriptTag.onload = resolve;
          scriptTag.onerror = () => {
            scriptTag.remove();
            reject(new Error('Failed to load script ' + scriptTag.src));
          };
          debug('Injecting script: ' + value);
        }
        scriptTag.setAttribute(name, value);
      }
      if (script.content) {
        scriptTag.textContent = script.content;
      }
      scriptTag.defer = true;
      scriptTag.async = false;

      head.appendChild(scriptTag);
      if (!hasSrc) {
        resolve();
      }
    });
  }

  // Number of leading scripts that have loaded, and the load shared by all elements
  let loadedScripts = 0;
  let scriptsPromise;

  function loadScripts(host) {
    if (!scriptsPromise) {
      // Another copy of @glimmer/validator may be on the page already (the page is
      // an Ember/Glimmer app itself, or embeds another one), and ours would throw
      // "has been included twice": clear its registration guard before loading.
      // See https://github.com/glimmerjs/glimmer-vm/issues/1252
      window[Symbol.for('GLIMMER_VALIDATOR_REGISTRATION')] = false;

      const pending = scripts
        .filter(isExecutable)
        .slice(loadedScripts)
        .map((script) => injectScript(script, document.head, host));

      scriptsPromise = Promise.allSettled(pending).then((results) => {
        const failed = results.findIndex(({ status }) => status === 'rejected');
        if (failed !== -1) {
          // Let a later element retry, from the first script that failed on, as
          // the ones after it may depend on it
          loadedScripts += failed;
          scriptsPromise = null;
          throw results[failed].reason;
        }
      });
    }

    return scriptsPromise;
  }

  function injectLinks(links, head, host) {
    for (const style of links) {
      let cssSelector = `link[href="${style.attributes.href}"]`;

      if (head.querySelector(cssSelector) !== null) {
        return;
      }

      let cssLink = document.createElement('link');
      for (let [name, value] of Object.entries(style.attributes)) {
        if (name === 'href') {
          value = prependHostIfRequired(value, host);
          debug('Injecting style: ' + value);
        }
        cssLink.setAttribute(name, value);
      }
      head.appendChild(cssLink);
    }
  }

  function injectStyles(styles, head) {
    for (const style of styles) {
      let styleNode = document.createElement('style');
      for (let [name, value] of Object.entries(style.attributes)) {
        styleNode.setAttribute(name, value);
      }
      if (style.content) {
        styleNode.textContent = style.content;
      }
      head.appendChild(styleNode);
    }
  }

  function getHost() {
    // Fetch host from our own script tag
    const scriptTag = document.querySelector('script[src$="/embed.js"]');
    if (!scriptTag)
      throw new Error('ember-embedded-snippet: Cannot find own script tag');

    return scriptTag.src
      .replace(/(https?:\/\/.*?)\/.*/g, '$1')
      .replace(/\/$/, '');
  }

  // Everything that belongs to a single element
  function injectAssets(head, host) {
    injectLinks(links, head, host);
    injectStyles(styles, head);
    scripts
      .filter((script) => !isExecutable(script))
      .forEach((script) => injectScript(script, head, host));
  }

  function prependHostIfRequired(url, host) {
    return url.match(/^https?:\/\/.*/) ? url : host + url;
  }

  function startApp(rootElement, config = {}) {
    debug(`Starting ember app "###APPNAME###"`);

    return require('###APPNAME###/app').default.create({
      rootElement,
      config,
    });
  }

  // Attributes handled by the custom element itself, not forwarded to the app
  const ownAttributes = ['shadow', 'class', 'eager', 'root-margin', 'loading'];

  class EmbeddedApp extends HTMLElement {
    #rootElement;
    #application;
    #booting = false;
    #embeddedService;

    #attributeObserver;

    async connectedCallback() {
      if (this.#application || this.#booting) {
        return;
      }

      this.setAttribute('loading', '');

      if (this.getAttribute('eager') !== null) {
        await this.#boot();
      } else {
        const rootMargin = this.getAttribute('root-margin') || '200px';
        const observer = new IntersectionObserver(
          (entries) => {
            if (entries[0].isIntersecting) {
              observer.disconnect();
              this.#boot();
            }
          },
          { rootMargin }
        );
        observer.observe(this);
      }
    }

    disconnectedCallback() {
      // Only moved within the document: keep the app running
      if (this.isConnected) {
        return;
      }

      if (this.#attributeObserver) {
        this.#attributeObserver.disconnect();
        this.#attributeObserver = null;
      }
      if (
        this.#application &&
        !this.#application.isDestroyed &&
        !this.#application.isDestroying
      ) {
        this.#application.destroy();
      }
      this.#application = null;
      this.#embeddedService = null;
    }

    #onAttributeChanged(name, oldValue, newValue) {
      if (oldValue === newValue) return;
      if (!this.#embeddedService) return;
      if (ownAttributes.includes(name)) return;

      const args = { ...this.#embeddedService.args, [name]: newValue };
      this.#embeddedService.args = Object.freeze(args);
    }

    get customArgs() {
      const args = this.getAttributeNames()
        .filter((attr) => !ownAttributes.includes(attr))
        .reduce(
          (args, attr) => ({ ...args, [attr]: this.getAttribute(attr) }),
          {}
        );

      return Object.freeze(args);
    }

    #createRootElement() {
      if (this.getAttribute('shadow') === null) {
        return this;
      }

      const rootElement = document.createElement('div');
      this.attachShadow({ mode: 'open' }).appendChild(rootElement);
      return rootElement;
    }

    async #boot() {
      if (this.#application || this.#booting) {
        return;
      }
      this.#booting = true;

      try {
        const host = getHost();

        if (!this.#rootElement) {
          this.#rootElement = this.#createRootElement();
          injectAssets(this.#rootElement, host);
        }

        await loadScripts(host);

        // Removed while loading: boots when it is added again
        if (this.isConnected) {
          this.#startApp();
        }
      } catch (error) {
        console.error(
          '[ember-embedded-snippet] Could not start the app',
          error
        );
      } finally {
        this.#booting = false;
      }
    }

    #startApp() {
      this.#application = startApp(this.#rootElement, {
        args: this.customArgs,
        webComponent: this,
      });

      // Store reference to embedded service for reactive attribute updates
      const owner = this.#application.__container__;
      if (owner) {
        this.#embeddedService = owner.lookup('service:embedded');
      }

      this.#attributeObserver = new MutationObserver((mutations) => {
        for (const mutation of mutations) {
          if (mutation.type === 'attributes') {
            this.#onAttributeChanged(
              mutation.attributeName,
              mutation.oldValue,
              this.getAttribute(mutation.attributeName)
            );
          }
        }
      });
      this.#attributeObserver.observe(this, {
        attributes: true,
        attributeOldValue: true,
      });

      this.removeAttribute('loading');
    }
  }

  customElements.define('###CENAME###', EmbeddedApp);
})();
