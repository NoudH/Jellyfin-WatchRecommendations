(function (root) {
    'use strict';

    const MOUNT_ID = 'watch-recommendations-custom-tab';
    const STYLE_ID = 'watch-recommendations-custom-tab-style';
    const PAGE_URL = '/WatchRecommendations/pages/watchRecommendationsPage';

    function showMessage(root, mount, message, retry) {
        const content = root.document.createElement('div');
        content.className = 'content-primary wr-custom-tabs-page';

        const status = root.document.createElement('p');
        status.className = 'fieldDescription';
        status.textContent = message;
        content.appendChild(status);

        if (retry) {
            const button = root.document.createElement('button');
            button.type = 'button';
            button.className = 'emby-button raised button-submit';
            button.textContent = 'Try again';
            button.addEventListener('click', retry);
            content.appendChild(button);
        }

        mount.replaceChildren(content);
    }

    function mountPage(html, mount, root) {
        const parsed = new root.DOMParser().parseFromString(html, 'text/html');
        const page = parsed.querySelector('[data-role="page"]');
        const section = page?.querySelector('.watch-recommendations-page');
        const pageScript = page?.querySelector('script');
        if (!section || !pageScript) throw new Error('The recommendations page could not be read.');

        const content = root.document.createElement('div');
        content.className = 'content-primary wr-custom-tabs-page';
        content.setAttribute('data-role', 'page');
        content.appendChild(root.document.importNode(section, true));
        mount.replaceChildren(content);

        const sourceStyle = parsed.querySelector('style');
        if (sourceStyle && !root.document.getElementById(STYLE_ID)) {
            const style = root.document.createElement('style');
            style.id = STYLE_ID;
            style.textContent = sourceStyle.textContent;
            root.document.head.appendChild(style);
        }

        const script = root.document.createElement('script');
        script.textContent = pageScript.textContent;
        content.appendChild(script);
    }

    async function loadPage(root, mount) {
        mount.dataset.wrCustomTabsLoading = 'true';
        showMessage(root, mount, 'Loading recommendations…');

        try {
            const api = root.ApiClient;
            if (typeof api?.ajax !== 'function' || typeof api?.getUrl !== 'function') {
                throw new Error('Jellyfin API is not ready.');
            }

            const html = await api.ajax({
                type: 'GET',
                url: api.getUrl(PAGE_URL),
                dataType: 'html'
            });
            if (mount.isConnected === false) return;

            mountPage(html, mount, root);
            mount.dataset.wrCustomTabsLoaded = 'true';
        } catch (error) {
            delete mount.dataset.wrCustomTabsLoading;
            root.console?.warn?.('Watch Recommendations: could not load the Custom Tabs page', error);
            showMessage(root, mount, 'Couldn’t load recommendations.', () => loadPage(root, mount));
        } finally {
            delete mount.dataset.wrCustomTabsLoading;
        }
    }

    function initialize(root) {
        const mount = root.document?.getElementById(MOUNT_ID);
        if (!mount || mount.dataset.wrCustomTabsLoaded === 'true' || mount.dataset.wrCustomTabsLoading === 'true') {
            return false;
        }

        void loadPage(root, mount);
        return true;
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = {initialize, mountPage};
    }

    if (root.document) initialize(root);
})(typeof window !== 'undefined' ? window : globalThis);