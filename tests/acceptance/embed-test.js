import { module, test } from 'qunit';

function waitFor(
  selector,
  { timeout = 1000, delay = 10, doc = document } = {}
) {
  return new Promise((resolve, reject) => {
    if (!doc) {
      reject(new Error('No valid document passed'));
      return;
    }
    const wait = (timeout) => {
      setTimeout(() => {
        if (doc.querySelector(selector)) {
          resolve();
        } else {
          const remainingTimeout = (timeout -= delay);
          if (remainingTimeout <= 0) {
            reject(new Error(`Timed out searching for ${selector}`));
          } else {
            wait(remainingTimeout);
          }
        }
      }, delay);
    };

    wait(timeout);
  });
}

module('Acceptance | embed', function (hooks) {
  hooks.before(function () {
    // Remove styles for leaking styles test.
    // We cannot remove them from tests/index.html unfortunatly, as Embroider won't allow this
    document.querySelector('link[href$="dummy.css"]').remove();
  });

  hooks.afterEach(function () {
    document.querySelector('#ember-testing').innerHTML = '';
  });

  module('no shadowDOM', function () {
    test('app loads', async function (assert) {
      const ce = document.createElement('dummy-app');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app .title');

      assert.dom('dummy-app .title').hasText('Welcome to Ember');
    });

    test('parent styles do leak into embedded app', async function (assert) {
      const ce = document.createElement('dummy-app');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app .title');

      assert.dom('dummy-app .title').hasStyle({
        color: 'rgb(255, 0, 0)',
      });
    });

    test('embedded styles do leak into parent', async function (assert) {
      const ce = document.createElement('dummy-app');
      document.querySelector('#ember-testing').appendChild(ce);

      const parentEl = document.createElement('button');
      parentEl.classList.add('something');
      document.querySelector('#ember-testing').appendChild(parentEl);

      await waitFor('dummy-app .title');

      assert.dom('.something').hasStyle({
        color: 'rgb(0, 0, 255)',
      });
    });

    test('can ignore files', async function (assert) {
      const ce = document.createElement('dummy-app');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app .title');

      assert.dom('script[src$="ignore.js"]').doesNotExist();
      assert.dom('link[href$="ignore.css"]').doesNotExist();
    });

    test('supports inline CSS', async function (assert) {
      const ce = document.createElement('dummy-app');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app .title');

      assert.dom('dummy-app .inline-red').hasStyle({
        color: 'rgb(255, 0, 0)',
      });
    });

    test('supports inline JS', async function (assert) {
      const ce = document.createElement('dummy-app');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app .title');

      assert.ok(
        window.__inline_script__,
        'global variable added by inline script exists.'
      );
    });

    test('supports inline JSON', async function (assert) {
      const ce = document.createElement('dummy-app');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app .title');

      assert.dom('script[data-test-json]').exists();
      assert.deepEqual(
        JSON.parse(
          document.querySelector('script[data-test-json]').textContent
        ),
        { foo: 'bar' }
      );
    });
  });

  module('shadowDOM', function () {
    test('app loads', async function (assert) {
      const ce = document.createElement('dummy-app');
      ce.setAttribute('shadow', '');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app');
      const shadowRoot = document.querySelector('dummy-app').shadowRoot;
      assert.ok('Expected shadow root', !!shadowRoot);
      await waitFor('.title', { doc: shadowRoot });

      assert.dom('.title', shadowRoot).hasText('Welcome to Ember');
    });

    test("parent styles don't leak into embedded app", async function (assert) {
      const ce = document.createElement('dummy-app');
      ce.setAttribute('shadow', '');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app');
      const shadowRoot = document.querySelector('dummy-app').shadowRoot;
      assert.ok('Expected shadow root', !!shadowRoot);
      await waitFor('.title', { doc: shadowRoot });

      assert.dom('.title', shadowRoot).hasStyle({
        color: 'rgb(0, 0, 255)',
      });
    });

    test("embedded styles don't leak into parent", async function (assert) {
      const ce = document.createElement('dummy-app');
      ce.setAttribute('shadow', '');
      document.querySelector('#ember-testing').appendChild(ce);

      const parentEl = document.createElement('button');
      parentEl.classList.add('something');
      document.querySelector('#ember-testing').appendChild(parentEl);

      await waitFor('dummy-app');
      const shadowRoot = document.querySelector('dummy-app').shadowRoot;
      assert.ok('Expected shadow root', !!shadowRoot);
      await waitFor('.title', { doc: shadowRoot });

      assert.dom('.something').hasStyle({
        color: 'rgb(255, 0, 0)',
      });
    });

    test('can ignore files', async function (assert) {
      const ce = document.createElement('dummy-app');
      ce.setAttribute('shadow', '');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app');
      const shadowRoot = document.querySelector('dummy-app').shadowRoot;
      assert.ok('Expected shadow root', !!shadowRoot);
      await waitFor('.title', { doc: shadowRoot });

      assert.dom('script[src$="ignore.js"]', shadowRoot).doesNotExist();
      assert.dom('link[href$="ignore.css"]', shadowRoot).doesNotExist();
    });

    test('supports inline CSS', async function (assert) {
      const ce = document.createElement('dummy-app');
      ce.setAttribute('shadow', '');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app');
      const shadowRoot = document.querySelector('dummy-app').shadowRoot;
      assert.ok('Expected shadow root', !!shadowRoot);
      await waitFor('.title', { doc: shadowRoot });

      assert.dom('.inline-red', shadowRoot).hasStyle({
        color: 'rgb(255, 0, 0)',
      });
    });

    test('supports inline JS', async function (assert) {
      const ce = document.createElement('dummy-app');
      ce.setAttribute('shadow', '');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app');
      const shadowRoot = document.querySelector('dummy-app').shadowRoot;
      assert.ok('Expected shadow root', !!shadowRoot);
      await waitFor('.title', { doc: shadowRoot });

      assert.ok(
        window.__inline_script__,
        'global variable added by inline script exists.'
      );
    });

    test('supports inline JSON', async function (assert) {
      const ce = document.createElement('dummy-app');
      ce.setAttribute('shadow', '');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app');
      const shadowRoot = document.querySelector('dummy-app').shadowRoot;
      assert.ok('Expected shadow root', !!shadowRoot);
      await waitFor('.title', { doc: shadowRoot });

      assert.dom('script[data-test-json]', shadowRoot).exists();
      assert.deepEqual(
        JSON.parse(
          shadowRoot.querySelector('script[data-test-json]').textContent
        ),
        { foo: 'bar' }
      );
    });
  });

  module('service', function () {
    test('custom arguments are exposed on service', async function (assert) {
      const ce = document.createElement('dummy-app');
      ce.setAttribute('foo', '1');
      ce.setAttribute('bar', '2');
      document.querySelector('#ember-testing').appendChild(ce);

      await waitFor('dummy-app .title');

      assert.dom('[data-test-arg]').exists({ count: 2 });
      assert.dom('[data-test-arg="foo"]').hasText('1');
      assert.dom('[data-test-arg="bar"]').hasText('2');
    });
  });

  module('several elements', function () {
    function addElement(attributes = {}) {
      const ce = document.createElement('dummy-app');
      for (const [name, value] of Object.entries(attributes)) {
        ce.setAttribute(name, value);
      }
      document.querySelector('#ember-testing').appendChild(ce);
      return ce;
    }

    const rendered = (ce) => waitFor('.title', { doc: ce });
    const liveFoo = (ce) =>
      ce.querySelector('[data-test-live-foo]').textContent.trim();
    const wait = () => new Promise((resolve) => setTimeout(resolve, 50));

    // [runs of the inline script, injected app scripts]
    const scriptRuns = () => [
      window.__inline_script__,
      document.head.querySelectorAll('script[src$="assets/dummy.js"]').length,
    ];

    test('boots on a page where glimmer is loaded already', async function (assert) {
      const iframe = document.createElement('iframe');
      iframe.srcdoc = `
        <script>window[Symbol.for('GLIMMER_VALIDATOR_REGISTRATION')] = true;</script>
        <script src="/embed.js"></script>
        <dummy-app eager></dummy-app>`;
      const loaded = new Promise((resolve) => (iframe.onload = resolve));
      document.querySelector('#ember-testing').appendChild(iframe);
      await loaded;

      await waitFor('dummy-app .title', { doc: iframe.contentDocument });

      assert.dom('dummy-app .title', iframe.contentDocument).exists();
    });

    test('boot together, with own args', async function (assert) {
      const elements = ['a', 'b', 'c'].map((foo) =>
        addElement({ eager: '', foo })
      );

      await Promise.all(elements.map(rendered));

      assert.deepEqual(elements.map(liveFoo), ['a', 'b', 'c']);
      assert.deepEqual(scriptRuns(), [1, 1], 'scripts ran once');
    });

    test('boot one after the other', async function (assert) {
      const first = addElement({ foo: 'a' });
      await rendered(first);
      const second = addElement({ foo: 'b' });
      await rendered(second);

      assert.deepEqual([first, second].map(liveFoo), ['a', 'b']);
      assert.deepEqual(scriptRuns(), [1, 1], 'scripts ran once');
    });

    test('attribute changes reach only their element', async function (assert) {
      const first = addElement({ foo: 'a' });
      const second = addElement({ foo: 'b' });
      await Promise.all([first, second].map(rendered));

      second.setAttribute('foo', 'changed');
      await wait();

      assert.deepEqual([first, second].map(liveFoo), ['a', 'changed']);
    });

    test('starts again when added again', async function (assert) {
      const ce = addElement({ foo: 'a' });
      await rendered(ce);

      ce.remove();
      await wait();
      ce.setAttribute('foo', 'b');
      document.querySelector('#ember-testing').appendChild(ce);
      await rendered(ce);
      await wait();

      assert.dom('.title', ce).exists({ count: 1 });
      assert.strictEqual(liveFoo(ce), 'b');

      // removed and added back in the same task
      ce.remove();
      document.querySelector('#ember-testing').appendChild(ce);
      await wait();

      assert.dom('.title', ce).exists({ count: 1 });
      ce.setAttribute('foo', 'c');
      await wait();
      assert.strictEqual(liveFoo(ce), 'c');
    });

    test('keeps running when moved', async function (assert) {
      const ce = addElement();
      await rendered(ce);
      const title = ce.querySelector('.title');
      const target = document.createElement('div');
      document.querySelector('#ember-testing').appendChild(target);

      target.appendChild(ce);
      await wait();

      assert.strictEqual(ce.querySelector('.title'), title);
    });

    test('does not start when removed while booting', async function (assert) {
      const ce = addElement({ eager: '' });
      ce.remove();
      await wait();

      assert.dom('.title', ce).doesNotExist();

      document.querySelector('#ember-testing').appendChild(ce);
      await rendered(ce);

      assert.dom('.title', ce).exists({ count: 1 });
    });
  });
});
