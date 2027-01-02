(function () {
  try {
    var stored = localStorage.getItem("sentinelx-theme");
    var dark = stored !== "light";
    document.documentElement.classList.toggle("dark", dark);
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
  } catch (_error) {
    // Sem acesso ao localStorage: usa o tema escuro padrão.
    document.documentElement.classList.add("dark");
    document.documentElement.style.colorScheme = "dark";
  }
})();
