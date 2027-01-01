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
      groupsEl.append(renderGroups(groups));
      bindGroupLayout();
    }

    statusEl.hidden = true;
    cardEl.hidden = false;
  }

  function renderGroups(groups) {
    const layout = document.createElement("div");
    layout.className = "car-layout";

    const nav = document.createElement("nav");
    nav.className = "car-nav";
    nav.setAttribute("aria-label", "Группы обслуживания");

    const panels = document.createElement("div");
    panels.className = "car-panels";

    groups.forEach((group, index) => {
      const id = `car-group-${index}`;
      const name = group && group.name ? group.name : "Группа";
      const services = group && Array.isArray(group.services) ? group.services : [];

      const button = document.createElement("button");
      button.type = "button";
      button.className = "car-nav__item";
      button.dataset.groupTarget = id;
      button.setAttribute("aria-pressed", index === 0 ? "true" : "false");
      if (index === 0) button.classList.add("is-active");

      const buttonName = document.createElement("span");
      buttonName.textContent = name;
      const buttonCount = document.createElement("em");
      buttonCount.textContent = String(services.length);
      button.append(buttonName, buttonCount);
      nav.append(button);

      panels.append(renderGroup(group, id, index === 0));
    });

    layout.append(nav, panels);
    return layout;
  }

  function renderGroup(group, id, isActive) {
    const section = document.createElement("details");
    section.className = "car-group";
    section.id = id;
    if (isActive) section.classList.add("is-active");

    const name = group && group.name ? group.name : "Группа";
    const summary = document.createElement("summary");
    summary.className = "car-group__summary";

    const title = document.createElement("h2");
    title.textContent = name;
    summary.append(title);

    const services = group && Array.isArray(group.services) ? group.services.slice().reverse() : [];
    const count = document.createElement("span");
    count.className = "car-group__count";
    count.textContent = formatServiceCount(services.length);
    summary.append(count);
    section.append(summary);

    const body = document.createElement("div");
    body.className = "car-group__body";

    const panelTitle = document.createElement("h2");
    panelTitle.className = "car-group__panel-title";
    panelTitle.textContent = name;
    body.append(panelTitle);

    if (services.length === 0) {
      const empty = document.createElement("p");
      empty.className = "car-empty";
      empty.textContent = "Записей нет.";
      body.append(empty);
    } else {
      const list = document.createElement("div");
      list.className = "car-services";
      services.forEach((service) => list.append(renderService(service)));
      body.append(list);
    }

    section.append(body);
    return section;
  }

  function bindGroupLayout() {
    const layout = groupsEl.querySelector(".car-layout");
    if (!layout) return;

    layout.querySelectorAll(".car-nav__item").forEach((button) => {
      button.addEventListener("click", () => selectGroup(button.dataset.groupTarget));
    });

    const media = window.matchMedia("(min-width: 721px)");
    const sync = () => syncGroupLayout(media.matches);
    sync();
    media.addEventListener("change", sync);
  }

  function selectGroup(id) {
    groupsEl.querySelectorAll(".car-nav__item").forEach((button) => {
      const active = button.dataset.groupTarget === id;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    groupsEl.querySelectorAll(".car-group").forEach((group) => {
      const active = group.id === id;
      group.classList.toggle("is-active", active);
      if (window.matchMedia("(min-width: 721px)").matches) {
        group.open = active;
      }
    });
  }

  function syncGroupLayout(isDesktop) {
    const groups = [...groupsEl.querySelectorAll(".car-group")];
    if (groups.length === 0) return;

    if (isDesktop) {
      const active = groups.find((group) => group.classList.contains("is-active")) || groups[0];
      selectGroup(active.id);
      return;
    }

    groups.forEach((group) => {
      group.open = false;
    });
  }

  function renderService(service) {
    const item = document.createElement("article");
    item.className = "car-service";

    const date = document.createElement("time");
    date.className = "car-service__date";
    const rawDate = service && typeof service.dt === "string" ? service.dt.trim() : "";
    if (rawDate) date.dateTime = rawDate;
    date.textContent = formatDate(service && service.dt);
    item.append(date);

    const body = document.createElement("div");
    body.className = "car-service__body";

    const facts = document.createElement("p");
    facts.className = "car-service__facts";
    facts.textContent = `${formatKm(service && service.odo)} · ${formatPrice(service && service.price)}`;
    body.append(facts);

    if (service && service.next_distance != null) {
      const next = document.createElement("p");
      next.className = "car-service__next";
      next.textContent = `Следующая замена через ${formatNumber(service.next_distance)} км`;
      body.append(next);
    }

    const description = service && typeof service.description === "string" ? service.description.trim() : "";
    if (description) {
      const text = document.createElement("p");
      text.className = "car-service__description";
      text.textContent = description;
      body.append(text);
    }

    item.append(body);
    return item;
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
    return Math.trunc(number).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0");
  }

  function formatServiceCount(count) {
    const n = Math.abs(Math.trunc(Number(count))) || 0;
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} запись`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} записи`;
    return `${n} записей`;
  }
})();
