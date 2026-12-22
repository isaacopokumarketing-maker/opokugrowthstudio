// Update the copyright year automatically
const yearElement = document.getElementById("current-year");

if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}


// Prevent patients from selecting a past appointment date
const dateInput = document.getElementById("appointment-date");

if (dateInput) {
    const today = new Date();
    const localDate = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    );

    dateInput.min = localDate.toISOString().split("T")[0];
}


// Handle appointment form submission
const appointmentForm = document.getElementById("appointment-form");

if (appointmentForm) {
    appointmentForm.addEventListener("submit", function (event) {
        event.preventDefault();

        // Validate the form
        if (!appointmentForm.checkValidity()) {
            appointmentForm.reportValidity();
            return;
        }

        // Get appointment details
        const patientName = document.getElementById("patient-name").value.trim();
        const patientPhone = document.getElementById("patient-phone").value.trim();
        const patientService = document.getElementById("patient-service").value;
        const appointmentDate = document.getElementById("appointment-date").value;
        const patientMessage = document.getElementById("patient-message").value.trim();

        // Prepare WhatsApp message
        const message = `
Hello GraceCare Clinic,

I would like to request an appointment.

Name: ${patientName}
Phone: ${patientPhone}
Service: ${patientService}
Preferred Date: ${appointmentDate}

Additional Message:
${patientMessage || "None"}

Thank you.
        `.trim();

        // Create WhatsApp link
        const whatsappURL =
            "https://wa.me/233595302576?text=" +
            encodeURIComponent(message);

        // Display confirmation message
        const formMessage = document.getElementById("form-message");

        if (formMessage) {
            formMessage.textContent =
                "Your appointment details are ready. WhatsApp will open so you can send your request.";
            formMessage.classList.add("visible");
        }

        // Open WhatsApp
        const whatsappWindow = window.open(whatsappURL, "_blank");

        if (whatsappWindow) {
            whatsappWindow.opener = null;
        } else {
            window.location.href = whatsappURL;
        }
    });
}
