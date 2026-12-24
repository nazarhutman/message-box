const form = document.querySelector("#message-form");
const statusMessage = document.querySelector("#form-status");
const submitButton = form.querySelector("button");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  statusMessage.textContent = "";
  submitButton.disabled = true;

  try {
    const response = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: form.elements.name.value,
        message: form.elements.message.value
      })
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Не вдалося надіслати повідомлення.");
    }

    form.reset();
    statusMessage.textContent = "Дякую! Повідомлення надіслано.";
    statusMessage.className = "status success";
  } catch (error) {
    statusMessage.textContent = error.message || "Не вдалося з'єднатися із сервером.";
    statusMessage.className = "status error";
  } finally {
    submitButton.disabled = false;
  }
});
