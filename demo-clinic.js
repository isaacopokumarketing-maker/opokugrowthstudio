

// Automatically update the copyright year
const yearElement = document.getElementById("current-year");

if (yearElement) {
    yearElement.textContent = new Date().getFullYear();
}


// Prevent selection of past appointment dates
const dateInput = document.getElementById("appointment-date");

if (dateInput) {
    const today = new Date();

    const localDate = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    );

    dateInput.min = localDate.toISOString().split("T")[0];
}


// Handle appointment request form
const appointmentForm = document.getElementById("appointment-form");

if (appointmentForm) {
    appointmentForm.addEventListener("submit", function (event) {
        event.preventDefault();

        // Validate all required fields
        if (!appointmentForm.checkValidity()) {
            appointmentForm.reportValidity();
            return;
        }

        // Collect appointment details
        const patientName = document
            .getElementById("patient-name")
            .value.trim();

        const patientPhone = document
            .getElementById("patient-phone")
            .value.trim();

        const patientService = document
            .getElementById("patient-service")
            .value;

        const appointmentDate = document
            .getElementById("appointment-date")
            .value;

        const patientMessage = document
            .getElementById("patient-message")
            .value.trim();


        // Prepare the WhatsApp message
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


        // Build the WhatsApp URL
        const whatsappURL =
            "https://wa.me/233595302576?text=" +
            encodeURIComponent(message);


        // Display request confirmation
        const formMessage = document.getElementById("form-message");

        if (formMessage) {
            formMessage.textContent =
                "Your appointment request has been prepared. WhatsApp will open so you can review and send your message.";

            formMessage.classList.add("visible");
        }


        // Open WhatsApp in a new tab
        const whatsappWindow = window.open(
            whatsappURL,
            "_blank",
            "noopener,noreferrer"
        );


        // Fallback if the browser blocks the new tab
        if (!whatsappWindow) {
            window.location.href = whatsappURL;
        }
    });
}
