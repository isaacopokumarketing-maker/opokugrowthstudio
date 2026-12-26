
// Update the copyright year
const currentYear = document.getElementById("current-year");

if (currentYear) {
  currentYear.textContent = new Date().getFullYear();
}

// Admissions enquiry form
const admissionsForm = document.getElementById("admissions-form");
const formMessage = document.getElementById("form-message");

if (admissionsForm) {
  admissionsForm.addEventListener("submit", function (event) {
    event.preventDefault();

    if (!admissionsForm.checkValidity()) {
      admissionsForm.reportValidity();
      return;
    }

    const parentName = document.getElementById("parent-name").value.trim();
    const parentPhone = document.getElementById("parent-phone").value.trim();
    const childName = document.getElementById("child-name").value.trim();
    const academicLevel = document.getElementById("academic-level").value;
    const classLevel = document.getElementById("class-level").value;
    const admissionMessage = document.getElementById("admission-message").value.trim();

    const message = `
School Admissions Enquiry

Parent/Guardian Name: ${parentName}
Parent/Guardian Phone: ${parentPhone}
Child's Name: ${childName}
Academic Level: ${academicLevel}
Class Applying For: ${classLevel || "Not specified"}
Additional Information: ${admissionMessage || "None"}
    `.trim();

    const whatsappURL =
      "https://wa.me/233595302576?text=" +
      encodeURIComponent(message);

    if (formMessage) {
      formMessage.textContent =
        "Your admissions enquiry is ready. WhatsApp will open so you can review and send your message.";

      formMessage.classList.add("visible");
    }

    const whatsappWindow = window.open(whatsappURL, "_blank");

    if (whatsappWindow) {
      whatsappWindow.opener = null;
    } else {
      window.location.href = whatsappURL;
    }
  });
}
