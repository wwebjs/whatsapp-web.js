const FRAME_CLOSED_ERROR = /Target closed|Session closed/i;
const BINDING_TIMEOUT_MS = 5000;
const BINDING_POLLING_MS = 100;

/**
 * Expose a function to the page if it does not exist
 *
 * NOTE:
 * Rewrite it to 'upsertFunction' after updating Puppeteer to 20.6 or higher
 * using page.removeExposedFunction
 * https://pptr.dev/api/puppeteer.page.removeexposedfunction
 *
 * @param {object} page - Puppeteer Page instance
 * @param {string} name
 * @param {Function} fn
 */
async function exposeFunctionIfAbsent(page, name, fn) {
    const exist = await page.evaluate((name) => {
        return !!window[name];
    }, name);
    if (exist) {
        return;
    }
    try {
        await page.exposeFunction(name, fn);
    } catch (error) {
        if (!FRAME_CLOSED_ERROR.test(error?.message)) throw error;

        // Puppeteer registers the function in every frame, so an iframe closing
        // meanwhile (e.g. WhatsApp's pdf-viewer) rejects the whole call. Calling
        // exposeFunction again would throw "already exists": check instead that
        // the main frame, the only one we need, received the binding.
        try {
            await page.waitForFunction(
                (name) => !!window[name],
                { polling: BINDING_POLLING_MS, timeout: BINDING_TIMEOUT_MS },
                name,
            );
        } catch {
            throw error;
        }
    }
}

module.exports = { exposeFunctionIfAbsent };
