/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-7e5eb42b'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "vite.svg",
    "revision": "b7c707f0892c05ca6bd8ed875054d59c"
  }, {
    "url": "registerSW.js",
    "revision": "402b66900e731ca748771b6fc5e7a068"
  }, {
    "url": "logo.png",
    "revision": "cfd1aef329ad9242211624127a130b5c"
  }, {
    "url": "index.html",
    "revision": "7a3236ae2f55845c6b218efaa0923aa2"
  }, {
    "url": "icon-512x512.png",
    "revision": "cfd1aef329ad9242211624127a130b5c"
  }, {
    "url": "icon-192x192.png",
    "revision": "10646921c1bd481b70aba654d3ade110"
  }, {
    "url": "assets/web-hut4N0f3.js",
    "revision": null
  }, {
    "url": "assets/web-N-AgENSH.js",
    "revision": null
  }, {
    "url": "assets/web-DcygWTlP.js",
    "revision": null
  }, {
    "url": "assets/web-Br_oA1Rt.js",
    "revision": null
  }, {
    "url": "assets/web-BpxPzzrA.js",
    "revision": null
  }, {
    "url": "assets/react-vendor-BgTOCCsk.js",
    "revision": null
  }, {
    "url": "assets/index-DDGA3utS.js",
    "revision": null
  }, {
    "url": "assets/index-BamyMVyI.css",
    "revision": null
  }, {
    "url": "assets/icons-vendor-COStNRPF.js",
    "revision": null
  }, {
    "url": "assets/charts-vendor-DxuWYMqZ.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_4364f80c.png",
    "revision": null
  }, {
    "url": "icon-192x192.png",
    "revision": "10646921c1bd481b70aba654d3ade110"
  }, {
    "url": "icon-512x512.png",
    "revision": "cfd1aef329ad9242211624127a130b5c"
  }, {
    "url": "logo.png",
    "revision": "cfd1aef329ad9242211624127a130b5c"
  }, {
    "url": "manifest.webmanifest",
    "revision": "eaf422237d953e2371c3a5d7f25616ad"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));

}));
