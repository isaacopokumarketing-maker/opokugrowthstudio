const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("login-form");
const loginButton = document.getElementById("login-button");
const loginMessage = document.getElementById("login-message");
const dashboardMessage = document.getElementById("dashboard-message");
const enquiryList = document.getElementById("enquiry-list");
const customerList = document.getElementById("customer-list");
const customerMessage = document.getElementById("customer-message");
const customerSearch = document.getElementById("customer-search");
const newCustomerName = document.getElementById("new-customer-name");
const newCustomerPhone = document.getElementById("new-customer-phone");
const newCustomerEmail = document.getElementById("new-customer-email");
const newCustomerBusiness = document.getElementById("new-customer-business");
const addCustomerButton = document.getElementById("add-customer");
const addCustomerMessage = document.getElementById("add-customer-message");
const projectName = document.getElementById("project-name");
const projectCustomer = document.getElementById("project-customer");
const projectStatus = document.getElementById("project-status");
const projectNotes = document.getElementById("project-notes");
const createProjectButton = document.getElementById("create-project");
const projectMessage = document.getElementById("project-message");
const projectListMessage = document.getElementById("project-list-message");
const projectList = document.getElementById("project-list");
const projectSearch = document.getElementById("project-search");
const projectFilter = document.getElementById("project-filter");

const allowedStatuses = [
  "New",
  "Contacted",
  "In Progress",
  "Completed"
];

function normalizeStatus(value) {
  const match = allowedStatuses.find(
    status => status.toLowerCase() ===
      String(value || "").toLowerCase()
  );

  return match || "New";
}

async function loadCustomers() {
  customerList.replaceChildren();

  document.getElementById("customer-count").textContent =
    "Loading customers...";

  customerMessage.textContent = "";

  try {
    const response = await fetch("/api/admin/customers");
    const result = await response.json();

    if (!response.ok || !result.success) {
      if (response.status === 401) {
        showLogin();
        loginMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      throw new Error(
        result.message || "Unable to load customers."
      );
    }

    const customers = result.customers || [];

    // Update dashboard customer summary
    document.getElementById("summary-customers").textContent =
      customers.length;

    let upcomingFollowUps = new Map();

    function updateFollowUpSummary() {
      let total = 0;

      upcomingFollowUps.forEach(noteIds => {
        total += noteIds.size;
      });

      document.getElementById("summary-followups").textContent =
        total;
    }

    function renderCustomers(searchTerm = "") {
      customerList.replaceChildren();

      const query = searchTerm.trim().toLowerCase();

      const filteredCustomers = customers.filter(customer => {
        const searchableText = [
          customer.full_name,
          customer.phone,
          customer.email,
          customer.business_type
        ].join(" ").toLowerCase();

        return searchableText.includes(query);
      });

      document.getElementById("customer-count").textContent =
        "Showing " + filteredCustomers.length +
        " of " + customers.length + " customer record(s)";

      if (filteredCustomers.length === 0) {
        const emptyMessage = document.createElement("p");

        emptyMessage.className = "empty-state";
        emptyMessage.textContent =
          query ? "No matching customers found." :
          "No customers found.";

        customerList.appendChild(emptyMessage);
        return;
      }

      filteredCustomers.forEach(customer => {
        const card = document.createElement("article");
        card.className = "enquiry-card";

        const heading = document.createElement("h3");
        heading.textContent =
          customer.full_name || "Unnamed customer";

        card.appendChild(heading);

        const fields = [
          ["Phone", customer.phone],
          ["Email", customer.email],
          ["Business type", customer.business_type],
          ["Date registered", customer.created_at]
        ];

        fields.forEach(([label, value]) => {
          const paragraph = document.createElement("p");

          paragraph.textContent =
            label + ": " + (value || "Not provided");

          card.appendChild(paragraph);
        });

        // Customer Edit and Delete Controls

        const customerActions = document.createElement("div");
        customerActions.classList.add("customer-actions-spacing");

        const editCustomerButton = document.createElement("button");
        editCustomerButton.type = "button";
        editCustomerButton.className = "admin-button";
        editCustomerButton.textContent = "Edit Customer";

        customerActions.appendChild(editCustomerButton);

        const deleteCustomerButton = document.createElement("button");
        deleteCustomerButton.type = "button";
        deleteCustomerButton.textContent = "Delete Customer";
        deleteCustomerButton.classList.add("customer-delete-spacing");

        customerActions.appendChild(deleteCustomerButton);
        card.appendChild(customerActions);

        const editCustomerForm = document.createElement("div");
        editCustomerForm.classList.add("customer-edit-form");

        card.appendChild(editCustomerForm);

        const customerInputs = {};

        [
          ["full_name", "Customer name", customer.full_name],
          ["phone", "Phone", customer.phone],
          ["email", "Email", customer.email],
          ["business_type", "Business type", customer.business_type]
        ].forEach(([key, placeholder, value]) => {
          const fieldInput = document.createElement("input");

          fieldInput.type = key === "email" ? "email" : "text";
          fieldInput.placeholder = placeholder;
          fieldInput.value = value || "";
          fieldInput.classList.add("customer-field-input");

          customerInputs[key] = fieldInput;
          editCustomerForm.appendChild(fieldInput);
        });

        const updateCustomerButton = document.createElement("button");
        updateCustomerButton.type = "button";
        updateCustomerButton.className = "admin-button";
        updateCustomerButton.textContent = "Update Customer";

        editCustomerForm.appendChild(updateCustomerButton);

        const cancelCustomerEdit = document.createElement("button");
        cancelCustomerEdit.type = "button";
        cancelCustomerEdit.textContent = "Cancel";
        cancelCustomerEdit.classList.add("customer-cancel-spacing");

        editCustomerForm.appendChild(cancelCustomerEdit);

        editCustomerButton.addEventListener("click", () => {
          editCustomerForm.classList.add("customer-edit-form-visible");
          editCustomerButton.classList.add("customer-edit-button-hidden");

          customerMessage.textContent =
            "Editing customer details.";
        });

        cancelCustomerEdit.addEventListener("click", () => {
          editCustomerForm.classList.remove("customer-edit-form-visible");
          editCustomerButton.classList.remove("customer-edit-button-hidden");

          customerMessage.textContent =
            "Customer editing cancelled.";
        });

        updateCustomerButton.addEventListener("click", async () => {
          updateCustomerButton.disabled = true;
          updateCustomerButton.textContent = "Updating...";

          try {
            const response = await fetch("/api/admin/customers", {
              method: "PUT",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                customerId: Number(customer.id),
                full_name: customerInputs.full_name.value,
                phone: customerInputs.phone.value,
                email: customerInputs.email.value,
                business_type: customerInputs.business_type.value
              })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
              if (response.status === 401) {
                showLogin();
                loginMessage.textContent =
                  "Your session has expired. Please sign in again.";
                return;
              }

              throw new Error(
                result.message || "Unable to update customer."
              );
            }

            await loadCustomers();

            customerMessage.classList.remove("admin-message-error");
            customerMessage.classList.add("admin-message-success");

            customerMessage.textContent =
              "Customer updated successfully.";

          } catch (error) {
            customerMessage.classList.remove("admin-message-success");
            customerMessage.classList.add("admin-message-error");

            customerMessage.textContent =
              error.message || "Unable to update customer.";

          } finally {
            updateCustomerButton.disabled = false;
            updateCustomerButton.textContent = "Update Customer";
          }
        });

        deleteCustomerButton.addEventListener("click", async () => {
          const confirmed = window.confirm(
            "Are you sure you want to delete this customer? This action cannot be undone."
          );

          if (!confirmed) {
            return;
          }

          deleteCustomerButton.disabled = true;
          deleteCustomerButton.textContent = "Deleting...";

          try {
            const response = await fetch("/api/admin/customers", {
              method: "DELETE",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                customerId: Number(customer.id)
              })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
              if (response.status === 401) {
                showLogin();
                loginMessage.textContent =
                  "Your session has expired. Please sign in again.";
                return;
              }

              throw new Error(
                result.message || "Unable to delete customer."
              );
            }

            await loadCustomers();

            customerMessage.classList.remove("admin-message-error");
            customerMessage.classList.add("admin-message-success");

            customerMessage.textContent =
              "Customer deleted successfully.";

          } catch (error) {
            customerMessage.classList.remove("admin-message-success");
            customerMessage.classList.add("admin-message-error");

            customerMessage.textContent =
              error.message || "Unable to delete customer.";

          } finally {
            deleteCustomerButton.disabled = false;
            deleteCustomerButton.textContent = "Delete Customer";
          }
        });

        const notesHeading = document.createElement("h3");
        notesHeading.textContent = "Customer Notes";

        card.appendChild(notesHeading);

        const noteInput = document.createElement("textarea");
        noteInput.placeholder = "Write a note about this customer...";
        noteInput.rows = 4;
        noteInput.maxLength = 5000;
        noteInput.classList.add("customer-note-input");

        card.appendChild(noteInput);

        const dateLabel = document.createElement("p");
        dateLabel.textContent = "Follow-up date:";

        card.appendChild(dateLabel);

        const dateInput = document.createElement("input");
        dateInput.type = "date";
        dateInput.classList.add("customer-followup-date-input");

        card.appendChild(dateInput);

        let editingNoteId = null;

        const saveButton = document.createElement("button");
        saveButton.type = "button";
        saveButton.className = "admin-button";
        saveButton.textContent = "Save Note";

        card.appendChild(saveButton);

        const cancelEditButton = document.createElement("button");
        cancelEditButton.type = "button";
        cancelEditButton.textContent = "Cancel Edit";
        cancelEditButton.classList.add("customer-note-cancel-hidden");

        card.appendChild(cancelEditButton);

        cancelEditButton.addEventListener("click", () => {
          editingNoteId = null;
          noteInput.value = "";
          dateInput.value = "";
          saveButton.textContent = "Save Note";

          cancelEditButton.classList.add("customer-note-cancel-hidden");

          customerMessage.textContent = "Editing cancelled.";
        });

        const notesHeading2 = document.createElement("h3");
        notesHeading2.textContent = "Previous Notes";
        notesHeading2.classList.add("customer-previous-notes-heading");

        card.appendChild(notesHeading2);

        const notesContainer = document.createElement("div");
        notesContainer.textContent = "Loading previous notes...";

        card.appendChild(notesContainer);

        async function loadPreviousNotes() {
          notesContainer.replaceChildren();

          try {
            const notesResponse = await fetch(
              "/api/admin/customer-notes?customerId=" +
              encodeURIComponent(customer.id)
            );

            const notesResult = await notesResponse.json();

            if (!notesResponse.ok || !notesResult.success) {
              if (notesResponse.status === 401) {
                showLogin();
                loginMessage.textContent =
                  "Your session has expired. Please sign in again.";
                return;
              }

              throw new Error(
                notesResult.message ||
                "Unable to load previous notes."
              );
            }

            const notes = notesResult.notes || [];

            // Count follow-ups due today through the next 7 days
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const sevenDaysAhead = new Date(today);
            sevenDaysAhead.setDate(today.getDate() + 7);

            const customerFollowUps = new Set();

            notes.forEach(note => {
              if (!note.follow_up_date) return;

              const [year, month, day] = note.follow_up_date
                .split("-")
                .map(Number);

              const followUpDate = new Date(year, month - 1, day);

              if (
                followUpDate >= today &&
                followUpDate <= sevenDaysAhead
              ) {
                customerFollowUps.add(note.id);
              }
            });

            upcomingFollowUps.set(customer.id, customerFollowUps);
            updateFollowUpSummary();

            if (notes.length === 0) {
              notesContainer.textContent = "No previous notes.";
              return;
            }

            notes.forEach(note => {
              const noteCard = document.createElement("div");
              noteCard.className = "enquiry-card";

              const noteText = document.createElement("p");
              noteText.textContent = note.note;

              noteCard.appendChild(noteText);

              const followUp = document.createElement("p");
              followUp.textContent =
                "Follow-up date: " +
                (note.follow_up_date || "Not set");

              noteCard.appendChild(followUp);

              const created = document.createElement("p");
              created.textContent =
                "Note created: " + note.created_at;

              noteCard.appendChild(created);

              const editButton = document.createElement("button");
              editButton.type = "button";
              editButton.textContent = "Edit Note";
              editButton.className = "admin-button";

              editButton.addEventListener("click", () => {
                editingNoteId = note.id;
                noteInput.value = note.note || "";
                dateInput.value = note.follow_up_date || "";
                saveButton.textContent = "Update Note";

                cancelEditButton.classList.remove(
                  "customer-note-cancel-hidden"
                );

                customerMessage.textContent =
                  "You are editing a customer note.";

                noteInput.focus();
              });

              noteCard.appendChild(editButton);

              const deleteButton = document.createElement("button");
              deleteButton.type = "button";
              deleteButton.textContent = "Delete Note";

              deleteButton.addEventListener("click", async () => {
                const confirmed = window.confirm(
                  "Are you sure you want to delete this customer note?"
                );

                if (!confirmed) {
                  return;
                }

                customerMessage.textContent = "";

                customerMessage.classList.remove(
                  "admin-message-success",
                  "admin-message-error"
                );

                deleteButton.disabled = true;
                deleteButton.textContent = "Deleting...";

                try {
                  const deleteResponse = await fetch(
                    "/api/admin/customer-notes",
                    {
                      method: "DELETE",
                      headers: {
                        "Content-Type": "application/json"
                      },
                      body: JSON.stringify({
                        noteId: Number(note.id),
                        customerId: Number(customer.id)
                      })
                    }
                  );

                  const deleteResult =
                    await deleteResponse.json();

                  if (
                    !deleteResponse.ok ||
                    !deleteResult.success
                  ) {
                    if (deleteResponse.status === 401) {
                      showLogin();
                      loginMessage.textContent =
                        "Your session has expired. Please sign in again.";
                      return;
                    }

                    throw new Error(
                      deleteResult.message ||
                      "Unable to delete note."
                    );
                  }

                  if (
                    Number(editingNoteId) === Number(note.id)
                  ) {
                    editingNoteId = null;
                    noteInput.value = "";
                    dateInput.value = "";
                    saveButton.textContent = "Save Note";

                    cancelEditButton.classList.add(
                      "customer-note-cancel-hidden"
                    );
                  }

                  customerMessage.classList.remove("admin-message-error");
                  customerMessage.classList.add("admin-message-success");

                  customerMessage.textContent =
                    "Customer note deleted successfully.";

                  await loadPreviousNotes();

                } catch (error) {
                  customerMessage.classList.remove("admin-message-success");
                  customerMessage.classList.add("admin-message-error");

                  customerMessage.textContent =
                    error.message || "Unable to delete note.";

                  deleteButton.disabled = false;
                  deleteButton.textContent = "Delete Note";
                }
              });

              noteCard.appendChild(deleteButton);
              notesContainer.appendChild(noteCard);
            });

          } catch (error) {
            notesContainer.textContent = error.message;
          }
        }

        saveButton.addEventListener("click", async () => {
          const note = noteInput.value.trim();

          if (!note) {
            customerMessage.textContent =
              "Please write a note before saving.";
            return;
          }

          saveButton.disabled = true;

          saveButton.textContent =
            editingNoteId ? "Updating..." : "Saving...";

          customerMessage.textContent = "";

          try {
            const isEditing = editingNoteId !== null;

            const saveResponse = await fetch(
              "/api/admin/customer-notes",
              {
                method: isEditing ? "PUT" : "POST",
                headers: {
                  "Content-Type": "application/json"
                },
                body: JSON.stringify({
                  noteId: editingNoteId,
                  customerId: Number(customer.id),
                  note: note,
                  followUpDate: dateInput.value
                })
              }
            );

            const saveResult = await saveResponse.json();

            if (!saveResponse.ok || !saveResult.success) {
              if (saveResponse.status === 401) {
                showLogin();
                loginMessage.textContent =
                  "Your session has expired. Please sign in again.";
                return;
              }

              throw new Error(
                saveResult.message || "Unable to save note."
              );
            }

            editingNoteId = null;
            noteInput.value = "";
            dateInput.value = "";
            saveButton.textContent = "Save Note";

            cancelEditButton.classList.add(
              "customer-note-cancel-hidden"
            );

            customerMessage.classList.remove("admin-message-error");
            customerMessage.classList.add("admin-message-success");

            customerMessage.textContent =
              isEditing
                ? "Customer note updated successfully."
                : "Customer note saved successfully.";

            await loadPreviousNotes();

          } catch (error) {
            customerMessage.classList.remove("admin-message-success");
            customerMessage.classList.add("admin-message-error");

            customerMessage.textContent =
              error.message || "Unable to save note.";

          } finally {
            saveButton.disabled = false;

            saveButton.textContent =
              editingNoteId !== null
                ? "Update Note"
                : "Save Note";
          }
        });

        customerList.appendChild(card);
        loadPreviousNotes();
      });
    }

    customerSearch.oninput = () => {
      renderCustomers(customerSearch.value);
    };

    renderCustomers(customerSearch.value);

  } catch (error) {
    document.getElementById("customer-count").textContent =
      "Customers could not be loaded.";

    customerMessage.textContent =
      error.message || "Please try again later.";
  }
}

// Add New Customer button handler
addCustomerButton.addEventListener("click", async () => {
  const fullName = newCustomerName.value.trim();
  const phone = newCustomerPhone.value.trim();
  const email = newCustomerEmail.value.trim();
  const businessType = newCustomerBusiness.value.trim();

  if (!fullName) {
    addCustomerMessage.textContent =
      "Please enter the customer name.";

    newCustomerName.focus();
    return;
  }

  addCustomerButton.disabled = true;
  addCustomerButton.textContent = "Adding...";
  addCustomerMessage.textContent = "";

  addCustomerMessage.classList.remove(
    "admin-message-success",
    "admin-message-error"
  );

  try {
    const response = await fetch("/api/admin/customers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        full_name: fullName,
        phone: phone,
        email: email,
        business_type: businessType
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      if (response.status === 401) {
        showLogin();
        loginMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      throw new Error(
        result.message || "Unable to add customer."
      );
    }

    addCustomerMessage.classList.remove("admin-message-error");
    addCustomerMessage.classList.add("admin-message-success");

    addCustomerMessage.textContent =
      result.message || "Customer created successfully.";

    newCustomerName.value = "";
    newCustomerPhone.value = "";
    newCustomerEmail.value = "";
    newCustomerBusiness.value = "";

    await loadCustomers();

  } catch (error) {
    addCustomerMessage.classList.remove("admin-message-success");
    addCustomerMessage.classList.add("admin-message-error");

    addCustomerMessage.textContent =
      error.message || "Unable to add customer.";

  } finally {
    addCustomerButton.disabled = false;
    addCustomerButton.textContent = "Add Customer";
  }
});

async function showDashboard(email) {
  loginSection.classList.add("hidden");
  dashboardSection.classList.remove("hidden");

  document.getElementById("admin-welcome").textContent =
    "Signed in as " + email;

  loadEnquiries();
  loadCustomers();
  await loadProjectCustomers();
  await loadProjects();
  await loadResourceSubscribers();
}

let projectCustomerRecords = [];

async function loadProjectCustomers() {
  projectCustomer.replaceChildren();

  const defaultOption = document.createElement("option");
  defaultOption.value = "";
  defaultOption.textContent = "Select customer";

  projectCustomer.appendChild(defaultOption);

  try {
    const response = await fetch("/api/admin/customers");
    const result = await response.json();

    if (!response.ok || !result.success) {
      if (response.status === 401) {
        showLogin();
        loginMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      throw new Error(
        result.message || "Unable to load customers."
      );
    }

    projectCustomerRecords = result.customers || [];

    projectCustomerRecords.forEach(customer => {
      const option = document.createElement("option");
      option.value = customer.id;

      option.textContent =
        (customer.full_name || "Unnamed customer") +
        " - " + (customer.phone || "No phone");

      projectCustomer.appendChild(option);
    });

  } catch (error) {
    projectMessage.textContent = error.message;
  }
}

async function loadProjects() {
  projectList.replaceChildren();
  projectList.textContent = "Loading projects...";

  try {
    const response = await fetch("/api/admin/projects");
    const result = await response.json();

    if (!response.ok || !result.success) {
      if (response.status === 401) {
        showLogin();
        loginMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      throw new Error(
        result.message || "Unable to load projects."
      );
    }

    const projects = result.projects || [];

    // Update active projects summary
    const activeProjects = projects.filter(
      project => project.status !== "Completed"
    );

    document.getElementById("summary-active-projects").textContent =
      activeProjects.length;

    projectList.replaceChildren();

    const searchTerm = projectSearch.value
      .trim()
      .toLowerCase();

    const selectedStatus = projectFilter.value;

    const filteredProjects = projects.filter(project => {
      const searchableText = [
        project.project_name,
        project.full_name,
        project.phone
      ].join(" ").toLowerCase();

      const matchesSearch =
        searchableText.includes(searchTerm);

      const matchesStatus =
        !selectedStatus ||
        project.status === selectedStatus;

      return matchesSearch && matchesStatus;
    });

    if (filteredProjects.length === 0) {
      const emptyMessage = document.createElement("p");

      emptyMessage.className = "empty-state";
      emptyMessage.textContent =
        projects.length === 0
          ? "No projects created yet."
          : "No matching projects found.";

      projectList.appendChild(emptyMessage);
      return;
    }

    filteredProjects.forEach(project => {
      const card = document.createElement("article");
      card.className = "enquiry-card";

      const heading = document.createElement("h3");
      heading.textContent = project.project_name;

      card.appendChild(heading);

      const customerInfo = document.createElement("p");
      customerInfo.textContent =
        "Customer: " +
        (project.full_name || "Unknown customer");

      card.appendChild(customerInfo);

      const phoneInfo = document.createElement("p");
      phoneInfo.textContent =
        "Phone: " + (project.phone || "Not provided");

      card.appendChild(phoneInfo);

      const created = document.createElement("p");
      created.textContent =
        "Date created: " + project.created_at;

      card.appendChild(created);

      const progressValues = {
        "Planning": 10,
        "In Progress": 50,
        "On Hold": 50,
        "Completed": 100
      };

      const progress = progressValues[project.status] || 0;

      const progressLabel = document.createElement("p");
      progressLabel.textContent =
        "Project progress: " + progress + "%";

      card.appendChild(progressLabel);

      const progressBar = document.createElement("progress");
      progressBar.max = 100;
      progressBar.value = progress;

      progressBar.setAttribute(
        "aria-label",
        "Project progress"
      );

      card.appendChild(progressBar);

      const nameLabel = document.createElement("label");
      nameLabel.textContent = "Project name";

      card.appendChild(nameLabel);

      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.value = project.project_name || "";
      nameInput.maxLength = 200;

      card.appendChild(nameInput);

      const customerLabel = document.createElement("label");
      customerLabel.textContent = "Customer";

      card.appendChild(customerLabel);

      const customerSelect = document.createElement("select");

      projectCustomerRecords.forEach(customerRecord => {
        const option = document.createElement("option");
        option.value = customerRecord.id;

        option.textContent =
          (customerRecord.full_name || "Unnamed customer") +
          " - " + (customerRecord.phone || "No phone");

        if (
          Number(customerRecord.id) ===
          Number(project.customer_id)
        ) {
          option.selected = true;
        }

        customerSelect.appendChild(option);
      });

      card.appendChild(customerSelect);

      const statusLabel = document.createElement("label");
      statusLabel.textContent = "Project status";

      card.appendChild(statusLabel);

      const statusSelect = document.createElement("select");

      [
        "Planning",
        "In Progress",
        "On Hold",
        "Completed"
      ].forEach(statusValue => {
        const option = document.createElement("option");
        option.value = statusValue;
        option.textContent = statusValue;

        if (statusValue === project.status) {
          option.selected = true;
        }

        statusSelect.appendChild(option);
      });

      card.appendChild(statusSelect);

      const notesLabel = document.createElement("label");
      notesLabel.textContent = "Project notes";

      card.appendChild(notesLabel);

      const notesInput = document.createElement("textarea");
      notesInput.rows = 4;
      notesInput.maxLength = 5000;
      notesInput.value = project.notes || "";

      card.appendChild(notesInput);

      const updateButton = document.createElement("button");
      updateButton.type = "button";
      updateButton.textContent = "Save Project Changes";

      card.appendChild(updateButton);

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.classList.add("project-delete-button");
      deleteButton.textContent = "Delete Project";

      card.appendChild(deleteButton);

      const message = document.createElement("p");
      message.className = "admin-message";
      message.setAttribute("role", "status");

      card.appendChild(message);

      updateButton.addEventListener("click", async () => {
        updateButton.disabled = true;
        updateButton.textContent = "Saving...";

        try {
          const updateResponse = await fetch(
            "/api/admin/projects",
            {
              method: "PUT",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                projectId: Number(project.id),
                customerId: Number(customerSelect.value),
                projectName: nameInput.value.trim(),
                status: statusSelect.value,
                notes: notesInput.value.trim()
              })
            }
          );

          const updateResult = await updateResponse.json();

          if (
            !updateResponse.ok ||
            !updateResult.success
          ) {
            if (updateResponse.status === 401) {
              showLogin();
              loginMessage.textContent =
                "Your session has expired. Please sign in again.";
              return;
            }

            throw new Error(
              updateResult.message ||
              "Unable to update project."
            );
          }

          await loadProjects();

          projectListMessage.classList.remove("admin-message-error");
          projectListMessage.classList.add("admin-message-success");

          projectListMessage.textContent =
            "Project updated successfully.";

        } catch (error) {
          projectListMessage.classList.remove("admin-message-success");
          projectListMessage.classList.add("admin-message-error");

          projectListMessage.textContent =
            error.message || "Unable to update project.";

        } finally {
          updateButton.disabled = false;
          updateButton.textContent = "Save Project Changes";
        }
      });

      deleteButton.addEventListener("click", async () => {
        const confirmed = window.confirm(
          "Are you sure you want to delete this project?"
        );

        if (!confirmed) {
          return;
        }

        deleteButton.disabled = true;
        deleteButton.textContent = "Deleting...";

        try {
          const deleteResponse = await fetch(
            "/api/admin/projects",
            {
              method: "DELETE",
              headers: {
                "Content-Type": "application/json"
              },
              body: JSON.stringify({
                projectId: Number(project.id)
              })
            }
          );

          const deleteResult = await deleteResponse.json();

          if (
            !deleteResponse.ok ||
            !deleteResult.success
          ) {
            if (deleteResponse.status === 401) {
              showLogin();
              loginMessage.textContent =
                "Your session has expired. Please sign in again.";
              return;
            }

            throw new Error(
              deleteResult.message ||
              "Unable to delete project."
            );
          }

          projectListMessage.classList.remove("admin-message-error");
          projectListMessage.classList.add("admin-message-success");

          projectListMessage.textContent =
            "Project deleted successfully.";

          await loadProjects();

        } catch (error) {
          projectListMessage.classList.remove("admin-message-success");
          projectListMessage.classList.add("admin-message-error");

          projectListMessage.textContent = error.message;

          deleteButton.disabled = false;
          deleteButton.textContent = "Delete Project";
        }
      });

      projectList.appendChild(card);
    });

  } catch (error) {
    projectList.textContent =
      error.message || "Unable to load projects.";
  }
}

projectSearch.addEventListener("input", loadProjects);
projectFilter.addEventListener("change", loadProjects);

createProjectButton.addEventListener("click", async () => {
  const name = projectName.value.trim();
  const customerId = projectCustomer.value;

  if (!name || !customerId) {
    projectMessage.textContent =
      "Please enter a project name and select a customer.";
    return;
  }

  createProjectButton.disabled = true;
  createProjectButton.textContent = "Creating project...";
  projectMessage.textContent = "";

  try {
    const response = await fetch("/api/admin/projects", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        projectName: name,
        customerId: Number(customerId),
        status: projectStatus.value,
        notes: projectNotes.value.trim()
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      if (response.status === 401) {
        showLogin();
        loginMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      throw new Error(
        result.message || "Unable to create project."
      );
    }

    projectMessage.classList.remove("admin-message-error");
    projectMessage.classList.add("admin-message-success");

    projectMessage.textContent =
      "Project created successfully.";

    projectName.value = "";
    projectCustomer.value = "";
    projectStatus.value = "Planning";
    projectNotes.value = "";

    await loadProjects();

  } catch (error) {
    projectMessage.classList.remove("admin-message-success");
    projectMessage.classList.add("admin-message-error");

    projectMessage.textContent =
      error.message || "Unable to create project.";

  } finally {
    createProjectButton.disabled = false;
    createProjectButton.textContent = "Create Project";
  }
});

// Resources Subscribers Management

let resourceSubscriberRecords = [];

function renderResourceSubscribers() {
  const subscriberList = document.getElementById(
    "resource-subscriber-list"
  );

  const subscriberCount = document.getElementById(
    "resource-subscriber-count"
  );

  const searchInput = document.getElementById(
    "resource-subscriber-search"
  );

  const searchTerm = searchInput.value.trim().toLowerCase();

  const filteredSubscribers = resourceSubscriberRecords.filter(
    subscriber =>
      subscriber.email.toLowerCase().includes(searchTerm)
  );

  subscriberList.replaceChildren();

  subscriberCount.textContent =
    "Total subscribers: " + resourceSubscriberRecords.length;

  if (filteredSubscribers.length === 0) {
    subscriberList.textContent =
      resourceSubscriberRecords.length === 0
        ? "No subscribers yet."
        : "No matching subscribers found.";

    return;
  }

  filteredSubscribers.forEach(subscriber => {
    const card = document.createElement("article");
    card.className = "enquiry-card";

    const email = document.createElement("h3");
    email.textContent = subscriber.email;

    card.appendChild(email);

    const date = document.createElement("p");
    date.textContent =
      "Date subscribed: " + subscriber.created_at;

    card.appendChild(date);

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "Delete Subscriber";

    deleteButton.addEventListener("click", async () => {
      const confirmed = window.confirm(
        "Are you sure you want to delete this subscriber?"
      );

      if (!confirmed) return;

      deleteButton.disabled = true;
      deleteButton.textContent = "Deleting...";

      const subscriberMessage = document.getElementById(
        "resource-subscriber-message"
      );

      subscriberMessage.textContent = "";

      subscriberMessage.classList.remove(
        "admin-message-success",
        "admin-message-error"
      );

      try {
        const response = await fetch(
          "/api/admin/resource-waitlist",
          {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              subscriberId: Number(subscriber.id)
            })
          }
        );

        const result = await response.json();

        if (!response.ok || !result.success) {
          if (response.status === 401) {
            showLogin();
            loginMessage.textContent =
              "Your session has expired. Please sign in again.";
            return;
          }

          throw new Error(
            result.message || "Unable to delete subscriber."
          );
        }

        await loadResourceSubscribers();

        subscriberMessage.classList.remove("admin-message-error");
        subscriberMessage.classList.add("admin-message-success");

        subscriberMessage.textContent =
          "Subscriber deleted successfully.";

      } catch (error) {
        subscriberMessage.classList.remove("admin-message-success");
        subscriberMessage.classList.add("admin-message-error");

        subscriberMessage.textContent =
          error.message || "Unable to delete subscriber.";

        deleteButton.disabled = false;
        deleteButton.textContent = "Delete Subscriber";
      }
    });

    card.appendChild(deleteButton);
    subscriberList.appendChild(card);
  });
}

async function loadResourceSubscribers() {
  const subscriberList = document.getElementById(
    "resource-subscriber-list"
  );

  const subscriberCount = document.getElementById(
    "resource-subscriber-count"
  );

  const message = document.getElementById(
    "resource-subscriber-message"
  );

  subscriberList.textContent = "Loading subscribers...";
  subscriberCount.textContent = "Loading subscribers...";
  message.textContent = "";

  try {
    const response = await fetch(
      "/api/admin/resource-waitlist"
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      if (response.status === 401) {
        showLogin();
        loginMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      throw new Error(
        result.message || "Unable to load subscribers."
      );
    }

    resourceSubscriberRecords = result.subscribers || [];

    // Update dashboard subscribers summary
    document.getElementById("summary-subscribers").textContent =
      resourceSubscriberRecords.length;

    renderResourceSubscribers();

  } catch (error) {
    subscriberList.replaceChildren();

    const errorMessage = document.createElement("p");
    errorMessage.className = "empty-state";

    errorMessage.textContent =
      error.message || "Subscribers could not be loaded. Please try again later.";

    subscriberList.appendChild(errorMessage);

    subscriberCount.textContent =
      "Unable to load subscribers.";
  }
}

document.getElementById(
  "resource-subscriber-search"
).addEventListener("input", renderResourceSubscribers);

function showLogin() {
  dashboardSection.classList.add("hidden");
  loginSection.classList.remove("hidden");

  enquiryList.replaceChildren();
  customerList.replaceChildren();
  projectList.replaceChildren();

  const resourceSubscriberList = document.getElementById(
    "resource-subscriber-list"
  );

  resourceSubscriberList.replaceChildren();

  document.getElementById(
    "resource-subscriber-count"
  ).textContent = "Sign in to view subscribers.";

  document.getElementById(
    "resource-subscriber-message"
  ).textContent = "";

  document.getElementById(
    "resource-subscriber-search"
  ).value = "";

  resourceSubscriberRecords = [];

  document.getElementById("enquiry-count").textContent =
    "Sign in to view enquiries.";

  document.getElementById("customer-count").textContent =
    "Sign in to view customers.";

  dashboardMessage.textContent = "";
  customerMessage.textContent = "";
  projectMessage.textContent = "";

  projectCustomer.replaceChildren();
  projectCustomerRecords = [];

  projectName.value = "";
  projectCustomer.value = "";
  projectStatus.value = "Planning";
  projectNotes.value = "";
  projectSearch.value = "";
  projectFilter.value = "";

  loginForm.reset();
  loginMessage.textContent = "";
}

async function checkSession() {
  try {
    const response = await fetch("/api/admin/session");
    const result = await response.json();

    if (result.authenticated) {
      showDashboard(result.email);
    } else {
      showLogin();
    }

  } catch {
    showLogin();

    loginMessage.textContent =
      "Unable to connect. Please refresh and try again.";
  }
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  loginButton.disabled = true;
  loginButton.textContent = "Signing in...";
  loginMessage.textContent = "";

  const email = document.getElementById("admin-email").value;
  const password = document.getElementById("admin-password").value;

  try {
    const response = await fetch("/api/admin/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      loginMessage.textContent =
        result.message || "Login failed. Please try again.";
      return;
    }

    loginForm.reset();
    await checkSession();

  } catch {
    loginMessage.textContent =
      "Unable to connect. Please try again.";

  } finally {
    loginButton.disabled = false;
    loginButton.textContent = "Sign In";
  }
});

async function editEnquiry(enquiry) {
  const service = prompt(
    "Edit service:",
    enquiry.service || ""
  );

  if (service === null) return;

  const trimmedService = service.trim();

  if (!trimmedService || trimmedService.length > 150) {
    dashboardMessage.classList.remove("admin-message-success");
    dashboardMessage.classList.add("admin-message-error");

    dashboardMessage.textContent =
      "Service is required and must be 150 characters or fewer.";

    return;
  }

  const projectDetails = prompt(
    "Edit project details:",
    enquiry.project_details || ""
  );

  if (projectDetails === null) return;

  if (projectDetails.length > 5000) {
    dashboardMessage.classList.remove("admin-message-success");
    dashboardMessage.classList.add("admin-message-error");

    dashboardMessage.textContent =
      "Project details must be 5000 characters or fewer.";

    return;
  }

  try {
    const response = await fetch("/api/admin/enquiries/edit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        enquiryId: enquiry.enquiry_id,
        service: trimmedService,
        projectDetails: projectDetails.trim()
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      if (response.status === 401) {
        showLogin();
        loginMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      throw new Error(
        result.message || "Unable to edit enquiry."
      );
    }

    await loadEnquiries();

    dashboardMessage.classList.remove("admin-message-error");
    dashboardMessage.classList.add("admin-message-success");

    dashboardMessage.textContent =
      result.message || "Enquiry updated successfully.";

  } catch (error) {
    dashboardMessage.classList.remove("admin-message-success");
    dashboardMessage.classList.add("admin-message-error");

    dashboardMessage.textContent =
      error.message || "Unable to edit enquiry.";
  }
}

async function deleteEnquiry(enquiry, button) {
  const confirmed = confirm(
    "Are you sure you want to delete this enquiry? The customer record will remain."
  );

  if (!confirmed) return;

  button.disabled = true;
  button.textContent = "Deleting...";

  try {
    const response = await fetch("/api/admin/enquiries/delete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        enquiryId: enquiry.enquiry_id
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      if (response.status === 401) {
        showLogin();
        loginMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      throw new Error(
        result.message || "Unable to delete enquiry."
      );
    }

    await loadEnquiries();

    dashboardMessage.classList.remove("admin-message-error");
    dashboardMessage.classList.add("admin-message-success");

    dashboardMessage.textContent =
      result.message || "Enquiry deleted successfully.";

  } catch (error) {
    dashboardMessage.classList.remove("admin-message-success");
    dashboardMessage.classList.add("admin-message-error");

    dashboardMessage.textContent =
      error.message || "Unable to delete enquiry.";

    button.disabled = false;
    button.textContent = "Delete Enquiry";
  }
}

async function updateEnquiryStatus(
  enquiryId, newStatus, button, badge
) {
  button.disabled = true;
  button.textContent = "Updating...";
  dashboardMessage.textContent = "";

  try {
    const response = await fetch("/api/admin/enquiries/status", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        enquiryId: enquiryId,
        status: newStatus
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      if (response.status === 401) {
        showLogin();
        loginMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      throw new Error(
        result.message || "Unable to update status."
      );
    }

    badge.textContent = "Status: " + newStatus;

    dashboardMessage.classList.remove("admin-message-error");
    dashboardMessage.classList.add("admin-message-success");

    dashboardMessage.textContent =
      "Enquiry status updated successfully.";

  } catch (error) {
    dashboardMessage.classList.remove("admin-message-success");
    dashboardMessage.classList.add("admin-message-error");

    dashboardMessage.textContent =
      error.message || "Unable to update status.";

  } finally {
    button.disabled = false;
    button.textContent = "Update Status";
  }
}

async function loadEnquiries() {
  enquiryList.replaceChildren();

  document.getElementById("enquiry-count").textContent =
    "Loading enquiries...";

  dashboardMessage.textContent = "";

  try {
    const response = await fetch("/api/admin/enquiries");
    const result = await response.json();

    if (!response.ok || !result.success) {
      if (response.status === 401) {
        showLogin();
        loginMessage.textContent =
          "Your session has expired. Please sign in again.";
        return;
      }

      throw new Error(
        result.message || "Unable to load enquiries."
      );
    }

    const enquiries = result.enquiries || [];

    document.getElementById("enquiry-count").textContent =
      enquiries.length + " enquiry record(s)";

    if (enquiries.length === 0) {
      enquiryList.textContent =
        "No enquiries have been received yet.";
      return;
    }

    enquiries.forEach(enquiry => {
      const card = document.createElement("article");
      card.className = "enquiry-card";

      const heading = document.createElement("h3");
      heading.textContent =
        enquiry.full_name || "Unnamed customer";

      card.appendChild(heading);

      const fields = [
        ["Phone", enquiry.phone],
        ["Email", enquiry.email],
        ["Business type", enquiry.business_type],
        ["Service", enquiry.service],
        ["Project details", enquiry.project_details],
        ["Date received", enquiry.created_at]
      ];

      fields.forEach(([label, value]) => {
        const paragraph = document.createElement("p");

        paragraph.textContent =
          label + ": " + (value || "Not provided");

        card.appendChild(paragraph);
      });

      const currentStatus = normalizeStatus(enquiry.status);

      const status = document.createElement("span");
      status.className = "status-label";
      status.textContent = "Status: " + currentStatus;

      card.appendChild(status);

      const controls = document.createElement("div");
      controls.className = "status-controls";

      const select = document.createElement("select");

      select.setAttribute(
        "aria-label",
        "Change status for " +
          (enquiry.full_name || "this enquiry")
      );

      allowedStatuses.forEach(statusOption => {
        const option = document.createElement("option");
        option.value = statusOption;
        option.textContent = statusOption;

        select.appendChild(option);
      });

      select.value = currentStatus;

      const updateButton = document.createElement("button");
      updateButton.type = "button";
      updateButton.className = "admin-button";
      updateButton.textContent = "Update Status";

      updateButton.addEventListener("click", () => {
        updateEnquiryStatus(
          enquiry.enquiry_id,
          select.value,
          updateButton,
          status
        );
      });

      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.className = "admin-button";
      editButton.textContent = "Edit Enquiry";

      editButton.addEventListener("click", () => {
        editEnquiry(enquiry);
      });

      controls.appendChild(select);
      controls.appendChild(updateButton);
      controls.appendChild(editButton);

      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.className = "admin-button";
      deleteButton.textContent = "Delete Enquiry";

      deleteButton.addEventListener("click", () => {
        deleteEnquiry(enquiry, deleteButton);
      });

      controls.appendChild(deleteButton);

      card.appendChild(controls);
      enquiryList.appendChild(card);
    });

  } catch (error) {
    enquiryList.replaceChildren();

    const errorMessage = document.createElement("p");
    errorMessage.className = "empty-state";

    errorMessage.textContent =
      error.message || "Enquiries could not be loaded. Please try again later.";

    enquiryList.appendChild(errorMessage);

    document.getElementById("enquiry-count").textContent =
      "Unable to load enquiries.";
  }
}

document.getElementById("logout-button").addEventListener(
  "click",
  async () => {
    try {
      const response = await fetch("/api/admin/logout", {
        method: "POST"
      });

      if (!response.ok) {
        throw new Error("Logout failed. Please try again.");
      }

      showLogin();
      loginMessage.textContent = "You have been logged out.";

    } catch {
      showLogin();

      loginMessage.textContent =
        "Logout could not be confirmed. Please try again and make sure you are connected.";
    }
  }
);

checkSession();
    
