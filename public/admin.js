const list = document.querySelector("#messages");
const statusMessage = document.querySelector("#inbox-status");

async function loadMessages() {
  try {
    const response = await fetch("/api/messages", { cache: "no-store" });

    if (!response.ok) {
      throw new Error("Не вдалося завантажити повідомлення.");
    }

    const messages = await response.json();
    list.replaceChildren();

    if (messages.length === 0) {
      statusMessage.textContent = "Поки що повідомлень немає.";
      return;
    }

    statusMessage.textContent = "";
    for (const message of messages) {
      const item = document.createElement("li");
      const heading = document.createElement("h2");
      const date = document.createElement("time");
      const body = document.createElement("p");

      heading.textContent = message.name;
      date.dateTime = message.created_at;
      date.textContent = new Date(message.created_at).toLocaleString("uk-UA");
      body.textContent = message.message;
      item.append(heading, date, body);
      list.append(item);
    }
  } catch (error) {
    statusMessage.textContent = error.message || "Не вдалося з'єднатися із сервером.";
    statusMessage.className = "status error";
  }
}

loadMessages();
