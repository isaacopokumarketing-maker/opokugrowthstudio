

// Update copyright year
const currentYear = document.getElementById("current-year");

if (currentYear) {
  currentYear.textContent = new Date().getFullYear();
}

// Service-specific WhatsApp booking
const bookingLinks = document.querySelectorAll(".service-book");

bookingLinks.forEach(function(link) {
  link.addEventListener("click", function(event) {
    event.preventDefault();

    const selectedService = link.getAttribute("data-service");

    const message = `Hello Crown & Glow Luxury Salon,

I would like to book an appointment.

Service: ${selectedService}

Please let me know your available dates and times.

Thank you.`;

    const whatsappURL =
      "https://wa.me/233595302576?text=" + encodeURIComponent(message);

    window.open(whatsappURL, "_blank", "noopener,noreferrer");
  });
});
