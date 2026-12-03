(function (window, document) {
  function buildIframe(parent, url, resize) {
    if (!parent) return;
    parent.innerHTML = "";
    var wrap = document.createElement("div");
    wrap.className = "calendly-inline-widget";
    wrap.style.position = "relative";
    wrap.style.minWidth = "320px";
    wrap.style.width = "100%";

    var iframe = document.createElement("iframe");
    var src = "/calendly-embed/?url=" + encodeURIComponent(url || "https://calendly.com/mohit-tayofinancebrokers/30min");
    iframe.src = src;
    iframe.title = "Calendly Scheduling Page";
    iframe.style.width = "100%";
    iframe.style.height = "680px";
    iframe.style.border = "0";
    iframe.style.display = "block";
    iframe.style.background = "#ffffff";
    wrap.appendChild(iframe);
    parent.appendChild(wrap);

    if (resize) {
      window.addEventListener("message", function (e) {
        if (e && e.data && e.data.event === "calendly.page_height" && e.data.payload && e.data.payload.height) {
          var h = parseInt(e.data.payload.height, 10);
          if (h > 400 && h < 1400) {
            iframe.style.height = h + "px";
          }
        }
      });
    }
  }

  window.Calendly = {
    initInlineWidget: function (options) {
      options = options || {};
      var parent = options.parentElement || document.getElementById("calendly-embed");
      buildIframe(parent, options.url, Boolean(options.resize));
    },
    initPopupWidget: function (options) {
      this.showPopupWidget(options && options.url);
    },
    showPopupWidget: function (url) {
      window.location.href = "/book-appointment/";
    },
    closePopupWidget: function () {}
  };
})(window, document);
