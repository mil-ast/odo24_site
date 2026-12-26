(() => {
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const statusEl = document.querySelector("[data-car-status]");
  const cardEl = document.querySelector("[data-car-card]");
  const nameEl = document.querySelector("[data-car-name]");
  const odoEl = document.querySelector("[data-car-odo]");
  const groupsEl = document.querySelector("[data-car-groups]");

  const token = readToken();
  if (!token || !UUID_RE.test(token)) {
    showStatus("Карточка не найдена.");
    return;
  }

  fetch(`/api/public/cars/${encodeURIComponent(token)}`, { cache: "no-store" })
    .then(async (response) => {
      if (response.status === 404) {
        showStatus("Карточка недоступна или публикация выключена.");
        return null;
      }
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.json();
    })
    .then((card) => {
      if (!card) return;
      renderCard(card);
    })
    .catch(() => {
      showStatus("Не удалось загрузить карточку. Обновите страницу.");
    });

  function readToken() {
    const pathMatch = location.pathname.match(/^\/car\/([^/]+)\/?$/);
    if (pathMatch) {
      return decodeURIComponent(pathMatch[1]);
    }
    return new URLSearchParams(location.search).get("token") || "";
  }

  function showStatus(message) {
    statusEl.hidden = false;
    statusEl.textContent = message;
    cardEl.hidden = true;
  }

  function renderCard(card) {
    const name = typeof card.name === "string" && card.name.trim() ? card.name.trim() : "Автомобиль";
    document.title = `${name} — сервисная книжка ODO24`;
    nameEl.textContent = name;
    odoEl.textContent = `${formatNumber(card.odo)} км`;

    groupsEl.replaceChildren();
    const groups = Array.isArray(card.groups) ? card.groups : [];
    if (groups.length === 0) {
      const empty = document.createElement("p");
      empty.className = "car-empty";
      empty.textContent = "Записей обслуживания пока нет.";
      groupsEl.append(empty);
    } else {
      groups.forEach((group) => groupsEl.append(renderGroup(group)));
    }

    statusEl.hidden = true;
    cardEl.hidden = false;
  }

  function renderGroup(group) {
    const section = document.createElement("section");
    section.className = "car-group";

    const title = document.createElement("h2");
    title.textContent = group && group.name ? group.name : "Группа";
    section.append(title);

    const services = group && Array.isArray(group.services) ? group.services : [];
    if (services.length === 0) {
      const empty = document.createElement("p");
      empty.className = "car-empty";
      empty.textContent = "Записей нет.";
      section.append(empty);
      return section;
    }

    const list = document.createElement("div");
    list.className = "car-services";
    services.forEach((service) => list.append(renderService(service)));
    section.append(list);
    return section;
  }

  function renderService(service) {
    const item = document.createElement("article");
    item.className = "car-service";

    const meta = document.createElement("dl");
    meta.className = "car-service__meta";
    meta.append(
      metaRow("Дата", formatDate(service && service.dt)),
      metaRow("Пробег", formatKm(service && service.odo)),
      metaRow("Цена", formatPrice(service && service.price)),
    );

    if (service && service.next_distance != null) {
      meta.append(metaRow("Следующая замена", `через ${formatNumber(service.next_distance)} км`));
    }

    item.append(meta);

    const description = service && typeof service.description === "string" ? service.description.trim() : "";
    if (description) {
      const text = document.createElement("p");
      text.className = "car-service__description";
      text.textContent = description;
      item.append(text);
    }

    return item;
  }

  function metaRow(label, value) {
    const wrap = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");
    dt.textContent = label;
    dd.textContent = value;
    wrap.append(dt, dd);
    return wrap;
  }

  function formatDate(value) {
    if (typeof value !== "string" || !value.trim()) return "—";
    const raw = value.trim();
    const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) return `${iso[3]}.${iso[2]}.${iso[1]}`;

    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) {
      const day = String(parsed.getDate()).padStart(2, "0");
      const month = String(parsed.getMonth() + 1).padStart(2, "0");
      return `${day}.${month}.${parsed.getFullYear()}`;
    }
    return raw;
  }

  function formatKm(value) {
    if (value == null || value === "") return "—";
    return `${formatNumber(value)} км`;
  }

  function formatPrice(value) {
    if (value == null || value === "") return "—";
    return `${formatNumber(value)} ₽`;
  }

  function formatNumber(value) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "—";
    return Math.trunc(number).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }
})();
