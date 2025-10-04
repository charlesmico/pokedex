{
  // Generation ranges (inclusive)
  const GEN_RANGES = {
    all: [1, 2000],
    1: [1, 151],
    2: [152, 251],
    3: [252, 386],
    4: [387, 493],
    5: [494, 649],
    6: [650, 721],
    7: [722, 809],
    8: [810, 905],
    9: [906, 1010],
  };

  const apiListUrl = "https://pokeapi.co/api/v2/pokemon?limit=2000"; // Fetch names + urls
  const grid = document.getElementById("grid");
  const status = document.getElementById("status");
  const searchInput = document.getElementById("search");
  const generationSelect = document.getElementById("generation");
  const resetBtn = document.getElementById("resetBtn");
  const loadMoreBtn = document.getElementById("loadMore");
  const loadMoreWrap = document.getElementById("loadMoreWrap");

  let allPokemon = []; // {name, url, id}
  let filtered = [];
  let perPage = 60;
  let shown = 0;

  async function init() {
    try {
      const res = await fetch(apiListUrl);
      const data = await res.json();
      allPokemon = data.results
        .map((r) => {
          // Extract id from url
          const parts = r.url.split("/").filter(Boolean);
          const id = Number(parts[parts.length - 1]);
          return { name: r.name, url: r.url, id };
        })
        .filter((p) => p.id && p.id <= 2000)
        .sort((a, b) => a.id - b.id);

      status.textContent = `Loaded ${allPokemon.length} Pokémon.`;
      filtered = allPokemon.slice();
      renderPage(true);
      attachListeners();
    } catch (err) {
      console.error(err);
      status.textContent = "Failed to load Pokémon list. Try again later.";
    }
  }

  function attachListeners() {
    searchInput.addEventListener("input", onFilterChanged);
    generationSelect.addEventListener("change", onFilterChanged);
    resetBtn.addEventListener("click", () => {
      searchInput.value = "";
      generationSelect.value = "all";
      onFilterChanged();
    });
    loadMoreBtn.addEventListener("click", () => renderPage());
    // modal close
    document.getElementById("closeModal").addEventListener("click", closeModal);
    document.getElementById("modal").addEventListener("click", (e) => {
      if (e.target.id === "modal") closeModal();
    });
  }

  function onFilterChanged() {
    const q = searchInput.value.trim().toLowerCase();
    const gen = generationSelect.value;
    const [gmin, gmax] = GEN_RANGES[gen];

    filtered = allPokemon.filter((p) => {
      const inGen = p.id >= gmin && p.id <= gmax;
      if (!inGen) return false;
      if (!q) return true;
      return (
        p.name.includes(q) || String(p.id).startsWith(q) || p.id === Number(q)
      );
    });

    renderPage(true);
  }

  function renderPage(reset = false) {
    if (reset) {
      grid.innerHTML = "";
      shown = 0;
      loadMoreWrap.style.display = "block";
    }
    if (shown >= filtered.length) {
      loadMoreWrap.style.display = "none";
      return;
    }

    const slice = filtered.slice(shown, shown + perPage);
    slice.forEach((p) => grid.appendChild(renderCard(p)));
    shown += slice.length;

    if (shown >= filtered.length) loadMoreWrap.style.display = "none";
    else loadMoreWrap.style.display = "block";

    // lazy load images
    observeImages();
  }

  function renderCard(p) {
    const card = document.createElement("article");
    card.className =
      "card bg-white rounded-xl p-3 shadow-sm flex flex-col items-center text-center";

    const img = document.createElement("img");
    img.alt = p.name;
    img.dataset.src = getArtworkUrl(p.id);
    img.className = "w-28 h-28 object-contain mb-2";
    img.loading = "lazy";

    const title = document.createElement("div");
    title.className = "capitalize font-semibold";
    title.textContent = `#${p.id} ${p.name}`;

    card.appendChild(img);
    card.appendChild(title);

    card.addEventListener("click", () => openModal(p));

    return card;
  }

  function getArtworkUrl(id) {
    // Official artwork fallback
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
  }

  // Lazy load using IntersectionObserver
  function observeImages() {
    const imgs = document.querySelectorAll("img[data-src]");
    if (!("IntersectionObserver" in window)) {
      imgs.forEach((img) => (img.src = img.dataset.src));
      imgs.forEach((img) => img.removeAttribute("data-src"));
      return;
    }

    const io = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const img = e.target;
            img.src = img.dataset.src;
            img.removeAttribute("data-src");
            obs.unobserve(img);
          }
        });
      },
      { rootMargin: "100px" }
    );

    imgs.forEach((img) => io.observe(img));
  }

  // Modal details
  async function openModal(p) {
    const modal = document.getElementById("modal");
    const title = document.getElementById("modalTitle");
    const image = document.getElementById("modalImage");
    const typesEl = document.getElementById("modalTypes");
    const abilitiesEl = document.getElementById("modalAbilities");
    const statsEl = document.getElementById("modalStats");
    const extra = document.getElementById("modalExtra");

    title.textContent = `#${p.id} ${capitalize(p.name)}`;
    image.src = getArtworkUrl(p.id);
    typesEl.innerHTML =
      '<span class="text-sm text-gray-500">Loading types...</span>';
    abilitiesEl.innerHTML = "<li>Loading...</li>";
    statsEl.innerHTML = "<div>Loading...</div>";
    extra.textContent = "";

    modal.classList.remove("hidden");
    modal.classList.add("flex");

    try {
      const res = await fetch(p.url);
      const d = await res.json();

      // Types
      typesEl.innerHTML = "";
      d.types.forEach((t) => {
        const s = document.createElement("span");
        s.textContent = capitalize(t.type.name);
        s.className = "px-2 py-1 rounded-full border text-sm";
        typesEl.appendChild(s);
      });

      // Abilities
      abilitiesEl.innerHTML = "";
      d.abilities.forEach((a) => {
        const li = document.createElement("li");
        li.textContent =
          (a.is_hidden ? "(Hidden) " : "") +
          capitalize(a.ability.name.replace("-", " "));
        abilitiesEl.appendChild(li);
      });

      // Stats
      statsEl.innerHTML = "";
      d.stats.forEach((s) => {
        const row = document.createElement("div");
        row.className = "flex justify-between text-sm";
        row.innerHTML = `<span>${capitalize(
          s.stat.name.replace("-", " ")
        )}</span><span>${s.base_stat}</span>`;
        statsEl.appendChild(row);
      });

      // More
      extra.textContent = `Height: ${d.height / 10} m • Weight: ${
        d.weight / 10
      } kg • Base exp: ${d.base_experience}`;
    } catch (err) {
      console.error(err);
      typesEl.innerHTML =
        '<span class="text-sm text-red-600">Failed to load details.</span>';
    }
  }

  function closeModal() {
    const modal = document.getElementById("modal");
    modal.classList.add("hidden");
    modal.classList.remove("flex");
  }

  function capitalize(s) {
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // Init
  init();
}
