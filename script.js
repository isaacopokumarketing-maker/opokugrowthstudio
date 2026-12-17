
/* =========================================
   OPOKU DIGITAL GROWTH STUDIO
   Main JavaScript
========================================= */

document.addEventListener("DOMContentLoaded", () => {

  /* =====================================
     1. MOBILE HAMBURGER MENU
  ===================================== */

  const menuToggle = document.querySelector(".menu-toggle");
  const mainNavigation = document.querySelector(".main-navigation");

  if (menuToggle && mainNavigation) {

    const navigationLinks = mainNavigation.querySelectorAll("a");

    function openMenu() {
      menuToggle.classList.add("active");
      mainNavigation.classList.add("active");

      menuToggle.setAttribute("aria-expanded", "true");
      menuToggle.setAttribute("aria-label", "Close navigation menu");
    }

    function closeMenu() {
      menuToggle.classList.remove("active");
      mainNavigation.classList.remove("active");

      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open navigation menu");
    }

    function toggleMenu() {
      const isOpen = menuToggle.getAttribute("aria-expanded") === "true";

      if (isOpen) {
        closeMenu();
      } else {
        openMenu();
      }
    }

    menuToggle.addEventListener("click", toggleMenu);

    // Close menu when a navigation link is clicked.
    navigationLinks.forEach((link) => {
      link.addEventListener("click", closeMenu);
    });

    // Close menu when the user taps outside it.
    document.addEventListener("click", (event) => {
      const clickedInsideMenu = mainNavigation.contains(event.target);
      const clickedToggle = menuToggle.contains(event.target);

      if (!clickedInsideMenu && !clickedToggle) {
        closeMenu();
      }
    });

    // Close menu when Escape is pressed.
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeMenu();
        menuToggle.focus();
      }
    });

    // Ensure the menu is closed when switching to desktop.
    window.addEventListener("resize", () => {
      if (window.innerWidth >= 900) {
        closeMenu();
      }
    });

  }


  /* =====================================
     2. FAQ ACCORDION
  ===================================== */

  const faqItems = document.querySelectorAll(".faq-item");

  faqItems.forEach((item) => {

    const question = item.querySelector(".faq-question");

    if (!question) return;

    question.addEventListener("click", () => {

      const isExpanded =
        question.getAttribute("aria-expanded") === "true";

      // Close every other FAQ item.
      faqItems.forEach((otherItem) => {

        const otherQuestion =
          otherItem.querySelector(".faq-question");

        if (otherQuestion && otherQuestion !== question) {
          otherQuestion.setAttribute("aria-expanded", "false");
        }

      });

      // Toggle the selected FAQ item.
      question.setAttribute(
        "aria-expanded",
        String(!isExpanded)
      );

    });

  });


  /* =====================================
     3. DYNAMIC FOOTER YEAR
  ===================================== */

  const currentYear = document.getElementById("current-year");

  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }


  /* =====================================
     4. CONTACT FORM HANDLER
  ===================================== */

  const contactForm = document.querySelector("#contact-form");

  if (contactForm) {

    const submitButton = contactForm.querySelector(
      'button[type="submit"], input[type="submit"]'
    );

    const formMessage = document.querySelector("#form-message");

    // Your business WhatsApp number goes here.
    // Use the international format without + or spaces.
    const whatsappNumber = "233000000000";

    contactForm.addEventListener("submit", (event) => {

      event.preventDefault();

      // Run browser validation.
      if (!contactForm.checkValidity()) {
        contactForm.reportValidity();
        return;
      }

      const formData = new FormData(contactForm);

      const name = formData.get("fullName")?.trim() || "";
      const phone = formData.get("phone")?.trim() || "";
      const email = formData.get("email")?.trim() || "";
      const businessType = formData.get("businessType") || "";
      const service = formData.get("service") || "";
      const details = formData.get("projectDetails")?.trim() || "";

      // Check required information.
      if (!name || (!phone && !email) || !businessType || !service || !details) {

        if (formMessage) {
          formMessage.textContent =
            "Please complete all required fields before submitting.";

          formMessage.className = "form-message error";
        }

        return;
      }

      // Prepare the enquiry message.
      const whatsappMessage =
        `Hello Opoku Digital Growth Studio,

I would like to enquire about your services.

Full Name: ${name}
WhatsApp Number: ${phone || "Not provided"}
Email: ${email || "Not provided"}
Business Type: ${businessType}
Service Needed: ${service}

Project Details:
${details}

Please contact me to discuss this project further.`;

      const whatsappURL =
        `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`;

      // Show confirmation before opening WhatsApp.
      if (formMessage) {
        formMessage.textContent =
          "Your enquiry is ready. You will be redirected to WhatsApp to send your message.";

        formMessage.className = "form-message success";
      }

      // Prevent repeated clicks while opening WhatsApp.
      if (submitButton) {
        submitButton.disabled = true;
      }

      const whatsappWindow = window.open(
        whatsappURL,
        "_blank",
        "noopener,noreferrer"
      );

      // Restore the button.
      if (submitButton) {
        submitButton.disabled = false;
      }

      // If the browser blocks the new tab, show a direct link.
      if (!whatsappWindow && formMessage) {

        formMessage.innerHTML =
          'Your enquiry is ready. <a href="' +
          whatsappURL +
          '" target="_blank" rel="noopener noreferrer">Tap here to send it on WhatsApp.</a>';

      }

    });

  }


  /* =====================================
     5. OPTIONAL SCROLL REVEAL
  ===================================== */

  const revealElements = document.querySelectorAll(
    ".service-card, .industry-card, .concept-card, .process-card"
  );

  if ("IntersectionObserver" in window) {

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {

        entries.forEach((entry) => {

          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            observer.unobserve(entry.target);
          }

        });

      },
      {
        threshold: 0.12
      }
    );

    revealElements.forEach((element) => {
      revealObserver.observe(element);
    });

  } else {

    revealElements.forEach((element) => {
      element.classList.add("visible");
    });

  }

});
