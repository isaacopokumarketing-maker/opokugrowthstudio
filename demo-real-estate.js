t

// AUTOMATIC COPYRIGHT YEAR

const currentYear = document.getElementById("current-year");

if (currentYear) {
    currentYear.textContent = new Date().getFullYear();
}


// PROPERTY SEARCH AND FILTERING

const searchForm = document.getElementById("property-search");

const propertyCards = document.querySelectorAll(".property-card");

const noResults = document.getElementById("no-results");


if (searchForm) {

    searchForm.addEventListener("submit", function(event) {

        event.preventDefault();

        const location = document.getElementById("location")
            .value.trim().toLowerCase();

        const type = document.getElementById("property-type").value;

        const purpose = document.getElementById("purpose").value;

        const maxPrice = document.getElementById("max-price").value;

        let visibleCount = 0;


        propertyCards.forEach(function(card) {

            const propertyLocation = card.dataset.location;

            const propertyType = card.dataset.type;

            const propertyPurpose = card.dataset.purpose;

            const propertyPrice = Number(card.dataset.price);


            const matchesLocation =
                !location || propertyLocation.includes(location);

            const matchesType =
                !type || propertyType === type;

            const matchesPurpose =
                !purpose || propertyPurpose === purpose;

            const matchesPrice =
                !maxPrice || propertyPrice <= Number(maxPrice);


            const matches =
                matchesLocation &&
                matchesType &&
                matchesPurpose &&
                matchesPrice;


            card.classList.toggle("property-hidden", !matches);


            if (matches) {
                visibleCount++;
            }

        });


        if (noResults) {
            noResults.classList.toggle("no-results-visible", visibleCount === 0);
        }

    });

}
