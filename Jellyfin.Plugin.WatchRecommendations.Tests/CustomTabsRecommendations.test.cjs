const assert = require('node:assert/strict');
const test = require('node:test');
const {initialize} = require('../Jellyfin.Plugin.WatchRecommendations/Integrations/CustomTabsRecommendations.js');

class FakeElement {
    constructor(tagName) {
        this.tagName = tagName;
        this.children = [];
        this.dataset = {};
        this.listeners = {};
        this.textContent = '';
        this.className = '';
    }

    appendChild(child) {
        this.children.push(child);
        child.parentElement = this;
        return child;
    }

    replaceChildren(...children) {
        this.children = children;
        children.forEach(child => {
            child.parentElement = this;
        });
    }

    addEventListener(name, callback) {
        this.listeners[name] = callback;
    }

    setAttribute(name, value) {
        this[name] = value;
    }
}

function createHarness(fetchPage) {
    const mount = new FakeElement('div');
    const section = new FakeElement('section');
    section.outerHTML = '<section class="watch-recommendations-page"></section>';
    const pageScript = new FakeElement('script');
    pageScript.textContent = 'window.__recommendationsPageStarted = true;';
    const page = new FakeElement('div');
    page.querySelector = selector => {
        if (selector === '.watch-recommendations-page') return section;
        if (selector === 'script') return pageScript;
        return null;
    };
    const style = new FakeElement('style');
    style.textContent = '.watch-recommendations-page { padding-top: 1em; }';
    const sourceDocument = {
        querySelector(selector) {
            if (selector === '[data-role="page"]') return page;
            if (selector === 'style') return style;
            return null;
        }
    };
    const document = {
        head: new FakeElement('head'),
        createElement: tagName => new FakeElement(tagName),
        getElementById: id => id === 'watch-recommendations-custom-tab' ? mount : null,
        importNode: node => node
    };
    const calls = [];
    const root = {
        document,
        DOMParser: class {
            parseFromString(html, contentType) {
                assert.equal(html, '<html>page</html>');
                assert.equal(contentType, 'text/html');
                return sourceDocument;
            }
        },
        ApiClient: {
            getUrl: path => `/jellyfin${path}`,
            ajax: async request => {
                calls.push(request);
                return fetchPage();
            }
        },
        console: {warn() {}}
    };

    return {root, mount, calls, document, section};
}

test('loads the authenticated recommendations page and mounts its native grid', async () => {
    const harness = createHarness(async () => '<html>page</html>');

    initialize(harness.root);
    await new Promise(resolve => setImmediate(resolve));

    assert.deepEqual(harness.calls, [{
        type: 'GET',
        url: '/jellyfin/WatchRecommendations/pages/watchRecommendationsPage',
        dataType: 'html'
    }]);
    const mountedPage = harness.mount.children[0];
    assert.equal(mountedPage.className, 'content-primary wr-custom-tabs-page');
    assert.equal(mountedPage.children[0], harness.section);
    assert.equal(harness.document.head.children[0].textContent,
        '.watch-recommendations-page { padding-top: 1em; }');
    assert.equal(mountedPage.children.at(-1).tagName, 'script');
    assert.equal(mountedPage.children.at(-1).textContent, 'window.__recommendationsPageStarted = true;');
});

test('shows a retry button when the recommendations page cannot be loaded', async () => {
    let attempts = 0;
    const harness = createHarness(async () => {
        attempts += 1;
        if (attempts === 1) throw new Error('request failed');
        return '<html>page</html>';
    });

    initialize(harness.root);
    await new Promise(resolve => setImmediate(resolve));

    const retryButton = harness.mount.children[0].children[1];
    assert.equal(retryButton.tagName, 'button');
    assert.equal(retryButton.textContent, 'Try again');
    retryButton.listeners.click();
    await new Promise(resolve => setImmediate(resolve));

    assert.equal(attempts, 2);
    assert.equal(harness.mount.children[0].className, 'content-primary wr-custom-tabs-page');
});