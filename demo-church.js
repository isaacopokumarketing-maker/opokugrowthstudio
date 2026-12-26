

document.addEventListener("DOMContentLoaded", function () {
  const menuToggle = document.getElementById("menu-toggle");
  const mainNav = document.getElementById("main-nav");
  const currentYear = document.getElementById("current-year");

  const churchWhatsApp = "233595302576";

  // Mobile navigation
  if (menuToggle && mainNav) {
    menuToggle.addEventListener("click", function () {
      const isOpen = mainNav.classList.toggle("active");

      menuToggle.setAttribute("aria-expanded", String(isOpen));
      menuToggle.setAttribute(
        "aria-label",
        isOpen ? "Close navigation menu" : "Open navigation menu"
      );

      menuToggle.textContent = isOpen ? "×" : "☰";
    });

    mainNav.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", function () {
        mainNav.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");
        menuToggle.setAttribute("aria-label", "Open navigation menu");
        menuToggle.textContent = "☰";
      });
    });
  }

  // Current copyright year
  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }

  // WhatsApp message function
  function sendWhatsAppMessage(message) {
    const url =
      "https://wa.me/" +
      churchWhatsApp +
      "?text=" +
      encodeURIComponent(message);

    const whatsappWindow = window.open(url, "_blank");

    if (whatsappWindow) {
      whatsappWindow.opener = null;
    } else {
      window.location.href = url;
    }
  }

  // Livestream demonstration
  const livestreamLink = document.getElementById("livestream-link");

  if (livestreamLink) {
    livestreamLink.addEventListener("click", function (event) {
      event.preventDefault();

      alert(
        "This is a website demonstration. The church's official livestream link can be connected here."
      );
    });
  }

  // Prayer request form
  const prayerForm = document.getElementById("prayer-form");

  if (prayerForm) {
    prayerForm.addEventListener("submit", function (event) {
      event.preventDefault();

      if (!prayerForm.checkValidity()) {
        prayerForm.reportValidity();
        return;
      }

      const name = document.getElementById("prayer-name").value.trim();
      const prayerMessage = document
        .getElementById("prayer-message")
        .value.trim();

      if (!name || !prayerMessage) {
        alert("Please enter your name and prayer request.");
        return;
      }

      const whatsappMessage =
        "Hello, I would like to submit a prayer request.\n\n" +
        "Name: " + name + "\n" +
        "Prayer Request: " + prayerMessage;

      sendWhatsAppMessage(whatsappMessage);
      prayerForm.reset();
    });
  }

  // Giving enquiry form
  const givingForm = document.getElementById("giving-form");

  if (givingForm) {
    givingForm.addEventListener("submit", function (event) {
      event.preventDefault();

      if (!givingForm.checkValidity()) {
        givingForm.reportValidity();
        return;
      }

      const name = document.getElementById("giving-name").value.trim();
      const purpose = document.getElementById("giving-purpose").value;
      const amount = document.getElementById("giving-amount").value.trim();

      if (!name || !purpose) {
        alert("Please enter your name and giving purpose.");
        return;
      }

      let whatsappMessage =
        "Hello, I would like to make a giving enquiry.\n\n" +
        "Name: " + name + "\n" +
        "Purpose: " + purpose;

      if (amount) {
        whatsappMessage += "\nAmount: GHS " + amount;
      }

      whatsappMessage +=
        "\n\nPlease provide more information about the giving process.";

      sendWhatsAppMessage(whatsappMessage);
      givingForm.reset();
    });
  }

  // Event enquiries
  document.querySelectorAll(".event-link").forEach(function (link) {
    link.addEventListener("click", function (event) {
      event.preventDefault();

      const eventName =
        link.dataset.event ||
        link.closest(".event-card")?.querySelector("h3")?.textContent.trim() ||
        "Church event";

      const whatsappMessage =
        "Hello, I would like to enquire about this church event: " +
        eventName +
        ". Please share more information.";

      sendWhatsAppMessage(whatsappMessage);
    });
  });
});
