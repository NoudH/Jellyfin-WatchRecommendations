const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const pagePath = path.join(__dirname, '../Jellyfin.Plugin.WatchRecommendations/PluginPages/RecommendationsPage.html');
const pageHtml = fs.readFileSync(pagePath, 'utf8');
const script = pageHtml.match(/<script>([\s\S]*?)<\/script>/)?.[1];

class FakeElement {
    constructor(tagName) {
        this.tagName = tagName.toUpperCase();
        this.children = [];
        this.dataset = {};
        this.style = {};
        this.attributes = {};
        this.listeners = {};
        this.className = '';
        this.textContent = '';
        this.hidden = false;
        this.disabled = false;
    }

    appendChild(child) {
        this.children.push(child);
        child.parentElement = this;
        return child;
    }

    replaceChildren(...children) {
        this.children = [];
        for (const child of children) this.appendChild(child);
    }

    setAttribute(name, value) {
        this.attributes[name] = String(value);
    }

    addEventListener(name, callback) {
        this.listeners[name] = callback;
    }
}

function createPageHarness(recommendations, jellyfinEnhanced) {
    const status = new FakeElement('p');
    const grid = new FakeElement('div');
    const reload = new FakeElement('button');
    const page = new FakeElement('section');
    page.querySelector = selector => ({'.wr-status': status, '.wr-grid': grid, '.wr-reload': reload})[selector] || null;

    const apiClient = {
        getCurrentUserId: () => 'current-user',
        getUrl: path => `/${path}`,
        getImageUrl: id => `/Items/${id}/Images/Primary`,
        async getJSON(path) {
            assert.equal(path, '/WatchRecommendations/recommendations');
            return {recommendations};
        }
    };
    const document = {
        querySelector: selector => selector === '.watch-recommendations-page' ? page : null,
        createElement: tagName => new FakeElement(tagName)
    };
    const warnings = [];
    const window = {
        ApiClient: apiClient,
        JellyfinEnhanced: jellyfinEnhanced,
        console: {warn: (...args) => warnings.push(args)}
    };

    vm.runInNewContext(script, {document, window, console: window.console});

    return {grid, reload, status, warnings};
}

async function settle() {
    await new Promise(resolve => setImmediate(resolve));
}

test('uses the Jellyfin page wrapper, button, and native wrapped-items grid', () => {
    assert.ok(script);
    assert.doesNotThrow(() => new Function(script));
    assert.match(pageHtml, /^<!DOCTYPE html>\s*<html lang="en">/);
    assert.match(pageHtml, /<head>\s*<title>Watch Recommendations<\/title>\s*<\/head>/);
    assert.match(pageHtml, /<body>\s*<div\b(?=[^>]*\bdata-role="page")(?=[^>]*\bclass="page type-interior")[^>]*>/);
    assert.match(pageHtml, /class="content-primary"/);
    assert.match(pageHtml, /class="emby-button raised button-submit wr-reload"/);
    assert.match(pageHtml, /<div\b(?=[^>]*\bis="emby-itemscontainer")(?=[^>]*\bclass="itemsContainer vertical-wrap[^"]*")[^>]*>/);
    assert.match(pageHtml, /<\/script>\s*<\/div>\s*<\/body>\s*<\/html>\s*$/);
    assert.doesNotMatch(pageHtml, /\.wr-card\s*\{/);
});

test('renders local recommendations as Jellyfin cards without requiring JE or KefinTweaks', async () => {
    const harness = createPageHarness([{
        item: {
            id: 'local-movie',
            name: 'Local movie',
            mediaType: 'Movie',
            isInLibrary: true
        }
    }]);

    await settle();

    assert.equal(harness.grid.children.length, 1);
    const card = harness.grid.children[0];
    assert.match(card.className, /\bcard\b/);
    assert.match(card.children[0].className, /\bcardBox\b/);
    assert.match(card.children[0].children[0].children[1].className, /\bcardImageContainer\b/);
    assert.equal(card.children[0].children[0].children[1].style.backgroundImage, 'url("/Items/local-movie/Images/Primary")');
    assert.equal(card.children[0].children[1].children[0].textContent, 'Local movie');
    assert.equal(harness.status.textContent, '');
});

test('renders linked off-library titles with the lazy-loaded JE Seerr card factory in ranked grid order', async () => {
    const cardFactoryCalls = [];
    const ensureCalls = [];
    const je = {
        jellyseerrAPI: {
            async checkUserStatus() {
                return {active: true, userFound: true};
            },
            async fetchMovieDetails(id) {
                assert.equal(id, 987);
                return {
                    title: 'Seerr movie',
                    posterPath: '/movie-poster.jpg',
                    voteAverage: 8.2,
                    mediaInfo: {jellyfinMediaId: 'must-not-be-carried-over'}
                };
            }
        },
        internals: {jellyseerrUi: {}},
        loader: {
            async ensure(groups) {
                ensureCalls.push(groups);
                je.internals.jellyseerrUi.createJellyseerrCard = function (item, active, userFound) {
                    cardFactoryCalls.push({item, active, userFound, owner: this});
                    const card = new FakeElement('div');
                    card.className = 'card overflowPortraitCard jellyseerr-card';
                    return card;
                };
            }
        }
    };
    const harness = createPageHarness([
        {
            item: {
                name: 'Seerr movie',
                mediaType: 'Movie',
                isInLibrary: false,
                providerIds: {Tmdb: '987'}
            }
        },
        {
            item: {
                id: 'local-series',
                name: 'Local series',
                mediaType: 'Series',
                isInLibrary: true
            }
        }
    ], je);

    await settle();

    assert.equal(ensureCalls.length, 1);
    assert.equal(ensureCalls[0][0], 'seerr');
    assert.equal(cardFactoryCalls.length, 1);
    assert.equal(cardFactoryCalls[0].active, true);
    assert.equal(cardFactoryCalls[0].userFound, true);
    assert.equal(cardFactoryCalls[0].owner, je.internals.jellyseerrUi);
    assert.equal(cardFactoryCalls[0].item.mediaType, 'movie');
    assert.equal(cardFactoryCalls[0].item.id, 987);
    assert.equal(cardFactoryCalls[0].item.posterPath, '/movie-poster.jpg');
    assert.equal(cardFactoryCalls[0].item.mediaInfo.jellyfinMediaId, undefined);
    assert.equal(harness.grid.children.length, 2);
    assert.deepEqual(harness.grid.children.map(card => card.style.order).sort(), ['0', '1']);
    assert.equal(harness.status.textContent, '');
});

test('keeps library results and hides external cards when the Jellyfin user is not linked to JE', async () => {
    let detailsCalls = 0;
    const je = {
        jellyseerrAPI: {
            async checkUserStatus() {
                return {active: true, userFound: false};
            },
            async fetchMovieDetails() {
                detailsCalls++;
                return {};
            }
        }
    };
    const harness = createPageHarness([
        {item: {id: 'local-movie', name: 'Local movie', mediaType: 'Movie', isInLibrary: true}},
        {item: {name: 'External movie', mediaType: 'Movie', isInLibrary: false, providerIds: {Tmdb: '123'}}}
    ], je);

    await settle();

    assert.equal(harness.grid.children.length, 1);
    assert.equal(detailsCalls, 0);
    assert.equal(harness.status.textContent, '');
});