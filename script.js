document.addEventListener("DOMContentLoaded", () => {

  // 1. MOBILE NAVIGATION
  const menuToggle = document.querySelector(".menu-toggle");
  const navigation = document.querySelector(".main-navigation");

  if (menuToggle && navigation) {
    menuToggle.addEventListener("click", () => {
      const isOpen = navigation.classList.toggle("active");
      menuToggle.setAttribute("aria-expanded", String(isOpen));
    });

    navigation.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        navigation.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });

    document.addEventListener("click", event => {
      if (
        !navigation.contains(event.target) &&
        !menuToggle.contains(event.target)
      ) {
        navigation.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");
      }
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        navigation.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");
      }
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth >= 900) {
        navigation.classList.remove("active");
        menuToggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // 2. FAQ ACCORDION
  const faqQuestions = document.querySelectorAll(".faq-question");

  faqQuestions.forEach(question => {
    question.addEventListener("click", () => {
      const currentItem = question.closest(".faq-item");
      const isExpanded =
        question.getAttribute("aria-expanded") === "true";

      document.querySelectorAll(".faq-item").forEach(item => {
        const button = item.querySelector(".faq-question");

        if (button) {
          button.setAttribute("aria-expanded", "false");
        }
      });

      if (currentItem && !isExpanded) {
        question.setAttribute("aria-expanded", "true");
      }
    });
  });

  // 3. AUTOMATIC FOOTER YEAR
  const currentYear = document.querySelector("#current-year");

  if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
  }

  // 4. CONTACT FORM AND CRM CONNECTION
  const contactForm = document.querySelector("#contact-form");
  const formMessage = document.querySelector("#form-message");

  if (contactForm) {
    const packageInput = contactForm.querySelector("#packageSelected");

if (packageInput) {
    const params = new URLSearchParams(window.location.search);
    const selectedPackage = params.get("package");

    if (selectedPackage) {
        packageInput.value = selectedPackage.trim().slice(0, 150);
    }
}
    contactForm.addEventListener("submit", async event => {
      event.preventDefault();

      if (!contactForm.checkValidity()) {
        contactForm.reportValidity();
        return;
      }

      const formData = new FormData(contactForm);

     const enquiry = {
    fullName: String(formData.get("fullName") || "").trim(),
    phone: String(formData.get("phone") || "").trim(),
    email: String(formData.get("email") || "").trim(),
    businessType: String(formData.get("businessType") || "").trim(),
    packageSelected: String(formData.get("packageSelected") || "").trim(),
    service: String(formData.get("service") || "").trim(),
    projectDetails: String(formData.get("projectDetails") || "").trim()
};
      if (!enquiry.phone && !enquiry.email) {
        if (formMessage) {
          formMessage.textContent =
            "Please provide your WhatsApp number or email address.";
        }
        return;
      }

      const submitButton = contactForm.querySelector(
        'button[type="submit"], input[type="submit"]'
      );

      const originalButtonText = submitButton
        ? submitButton.textContent
        : "";

      // Open a temporary tab during the user's click.
      // This allows WhatsApp to open after the CRM saves the enquiry.
      const whatsappWindow = window.open("about:blank", "_blank");

      if (submitButton) {
        submitButton.disabled = true;
        if (submitButton.tagName === "BUTTON") {
          submitButton.textContent = "Sending enquiry...";
        }
      }

      if (formMessage) {
        formMessage.textContent = "Saving your enquiry...";
      }

      try {
        const response = await fetch("/api/enquiries", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify(enquiry)
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to save your enquiry."
          );
        }

     const whatsappMessage = [
    "NEW WEBSITE ENQUIRY",
    "",
    "Full Name: " + enquiry.fullName,
    "WhatsApp Number: " + (enquiry.phone || "Not provided"),
    "Email: " + (enquiry.email || "Not provided"),
    "Business Type: " + enquiry.businessType,
    "Package Selected: " + (enquiry.packageSelected || "Not specified"),
    "Service Needed: " + enquiry.service,
    "Project Details: " + enquiry.projectDetails
].join("\n");

        const whatsappURL =
          "https://wa.me/233595302576?text=" +
          encodeURIComponent(whatsappMessage);

        if (formMessage) {
          formMessage.textContent =
            "Your enquiry has been saved successfully. Opening WhatsApp...";
        }

        contactForm.reset();

        if (whatsappWindow) {
          whatsappWindow.location.href = whatsappURL;
        } else {
          window.location.href = whatsappURL;
        }

      } catch (error) {
        if (whatsappWindow) {
          whatsappWindow.close();
        }

        if (formMessage) {
          formMessage.textContent =
            error.message ||
            "Something went wrong. Please try again.";
        }

      } finally {
        if (submitButton) {
          submitButton.disabled = false;

          if (submitButton.tagName === "BUTTON") {
            submitButton.textContent = originalButtonText;
          }
        }
      }
    });
  }

  // 5. SCROLL REVEAL ANIMATIONS
 const revealElements = document.querySelectorAll(
  ".service-card, .industry-card, .concept-card, .process-card, .about-grid"
);
  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add("visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.15 }
    );

    revealElements.forEach(element => {
      revealObserver.observe(element);
    });
  } else {
    revealElements.forEach(element => {
      element.classList.add("visible");
    });
  }


  // 6. PORTFOLIO WEBSITE PREVIEW
  const previewModal = document.querySelector("#preview-modal");
  const previewFrame = document.querySelector("#preview-frame");
  const previewTitle = document.querySelector("#preview-title");
  const previewClose = document.querySelector("#preview-close");
  const previewFullLink = document.querySelector("#preview-full-link");

  if (
    previewModal &&
    previewFrame &&
    previewTitle &&
    previewClose &&
    previewFullLink
  ) {
    let previousFocus = null;

    const openPreview = card => {
      const previewPage = card.dataset.preview;
      const title = card.dataset.previewTitle;

      if (!previewPage || !title) return;

      previousFocus = document.activeElement;

      previewTitle.textContent = title;
      previewFrame.src = previewPage;
      previewFullLink.href = previewPage;

      previewModal.classList.add("active");
      previewModal.setAttribute("aria-hidden", "false");

      document.body.classList.add("modal-open");
      previewClose.focus();
    };

    const closePreview = () => {
      previewModal.classList.remove("active");
      previewModal.setAttribute("aria-hidden", "true");

      previewFrame.src = "about:blank";
      document.body.classList.remove("modal-open");

      if (previousFocus) {
        previousFocus.focus();
      }
    };

    document.querySelectorAll(".concept-card[data-preview]").forEach(card => {
      card.addEventListener("click", event => {
        if (event.target.closest("a, button")) return;

        openPreview(card);
      });

      card.addEventListener("keydown", event => {
        if (event.target !== card) return;

        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openPreview(card);
        }
      });
    });

    previewClose.addEventListener("click", closePreview);

    previewModal.addEventListener("click", event => {
      if (event.target === previewModal) {
        closePreview();
      }
    });

    document.addEventListener("keydown", event => {
      if (
        event.key === "Escape" &&
        previewModal.classList.contains("active")
      ) {
        closePreview();
      }
    });
  }
    // 7. INDUSTRY INFORMATION POPUP
  const industryModal = document.querySelector("#industry-modal");
  const industryModalTitle = document.querySelector("#industry-modal-title");
  const industryModalChallenge = document.querySelector("#industry-modal-challenge");
  const industryModalSolution = document.querySelector("#industry-modal-solution");
  const industryModalClose = document.querySelector("#industry-modal-close");

  if (
    industryModal &&
    industryModalTitle &&
    industryModalChallenge &&
    industryModalSolution &&
    industryModalClose
  ) {
    let previousIndustryFocus = null;

    const openIndustryModal = card => {
      previousIndustryFocus = document.activeElement;

      industryModalTitle.textContent = card.dataset.infoTitle || "Digital Solutions";
      industryModalChallenge.textContent = card.dataset.infoChallenge || "";
      industryModalSolution.textContent = card.dataset.infoSolution || "";

      industryModal.classList.add("active");
      industryModal.setAttribute("aria-hidden", "false");
      document.body.classList.add("modal-open");
      industryModalClose.focus();
    };

    const closeIndustryModal = () => {
      industryModal.classList.remove("active");
      industryModal.setAttribute("aria-hidden", "true");
      document.body.classList.remove("modal-open");

      if (previousIndustryFocus) {
        previousIndustryFocus.focus();
      }
    };

    document.querySelectorAll(".industry-card[data-info-title]").forEach(card => {
      card.addEventListener("click", () => {
        openIndustryModal(card);
      });

      card.addEventListener("keydown", event => {
        if (event.target !== card) return;

        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openIndustryModal(card);
        }
      });
    });

    industryModalClose.addEventListener("click", closeIndustryModal);

    industryModal.addEventListener("click", event => {
      if (event.target === industryModal) {
        closeIndustryModal();
      }
    });

    document.addEventListener("keydown", event => {
      if (
        event.key === "Escape" &&
        industryModal.classList.contains("active")
      ) {
        closeIndustryModal();
      }
    });
  }
        
  // 8. RESOURCES EMAIL WAITLIST
  const resourceWaitlistForm = document.querySelector(
    "#resource-waitlist-form"
  );

  const resourceWaitlistMessage = document.querySelector(
    "#resource-waitlist-message"
  );

  if (resourceWaitlistForm && resourceWaitlistMessage) {
    resourceWaitlistForm.addEventListener("submit", async event => {
      event.preventDefault();

      if (!resourceWaitlistForm.checkValidity()) {
        resourceWaitlistForm.reportValidity();
        return;
      }

      const emailInput = resourceWaitlistForm.querySelector(
        'input[name="email"]'
      );

      const submitButton = resourceWaitlistForm.querySelector(
        'button[type="submit"]'
      );

      const email = emailInput.value.trim().toLowerCase();
      const originalButtonText = submitButton.textContent;

      submitButton.disabled = true;
      submitButton.textContent = "Please wait...";
      resourceWaitlistMessage.textContent = "Submitting your email...";

      try {
        const response = await fetch("/api/resource-waitlist", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email })
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Unable to submit your email. Please try again."
          );
        }

        resourceWaitlistMessage.textContent =
          result.message || "Thank you! You'll hear from us when new resources arrive.";

        resourceWaitlistForm.reset();

      } catch (error) {
        resourceWaitlistMessage.textContent =
          error.message || "Something went wrong. Please try again.";

      } finally {
        submitButton.disabled = false;
        submitButton.textContent = originalButtonText;
      }
    });
  }
    // 9. DIGITAL STORE INTEREST CLICK TRACKING
  document.addEventListener("click", event => {
    const clickedElement =
      event.target instanceof Element ? event.target : null;

    const storeLink = clickedElement?.closest(
      "a[data-product-name]"
    );

    if (!storeLink) return;

    const productName = storeLink.dataset.productName;

    if (!productName) return;

    fetch("/api/store-activity", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        product_name: productName
      }),
      keepalive: true
    }).catch(() => {
      // Tracking failure must not interrupt WhatsApp.
    });
  });
});
// Highlight the selected digital store category
document.querySelectorAll(".store-category-card[href^='#']").forEach(link => {
  link.addEventListener("click", () => {
    const targetId = link.getAttribute("href").slice(1);
    const target = document.getElementById(targetId);

    if (!target) return;

    document.querySelectorAll(".store-target-highlight").forEach(element => {
      element.classList.remove("store-target-highlight");
    });

    setTimeout(() => {
      target.classList.remove("store-target-highlight");
      void target.offsetWidth;
      target.classList.add("store-target-highlight");
    }, 100);

    setTimeout(() => {
      target.classList.remove("store-target-highlight");
    }, 2300);
  });
});

