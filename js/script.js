/* Aperture Works: page behaviour. Sections: nav, reveal, counters, form, 3D lens. */
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Navigation: add background after scrolling ---------- */
const siteNav = document.querySelector(".site-nav");
window.addEventListener("scroll", () => {
  siteNav.classList.toggle("is-scrolled", window.scrollY > 40);
}, { passive: true });

// Close the mobile menu after choosing a link
document.querySelectorAll("#navMenu a").forEach((link) => {
  link.addEventListener("click", () => {
    const menu = bootstrap.Collapse.getInstance(document.getElementById("navMenu"));
    if (menu) menu.hide();
  });
});

/* ---------- Scroll reveal with staggered delay ---------- */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add("is-visible");
    revealObserver.unobserve(entry.target);
  });
}, { threshold: 0.15 });

document.querySelectorAll(".reveal").forEach((element, index) => {
  element.style.transitionDelay = `${(index % 4) * 90}ms`;
  revealObserver.observe(element);
});

/* ---------- Animated statistics ---------- */
function animateCounter(element) {
  const target = Number(element.dataset.count);
  if (prefersReducedMotion) { element.textContent = target; return; }
  const duration = 1400;
  const startTime = performance.now();
  function step(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    element.textContent = Math.round(target * eased);
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

const counterObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.querySelectorAll("[data-count]").forEach(animateCounter);
    counterObserver.unobserve(entry.target);
  });
}, { threshold: 0.4 });
counterObserver.observe(document.getElementById("stats"));

/* ---------- Contact form validation ---------- */
const contactForm = document.getElementById("contactForm");
const formStatus = document.getElementById("formStatus");

const validators = {
  name: (value) => (value.trim().length >= 2 ? "" : "Please enter your name."),
  email: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? "" : "Please enter a valid email address."),
  message: (value) => (value.trim().length >= 10 ? "" : "Please describe your project (at least 10 characters).")
};

function validateField(field) {
  const message = validators[field.name](field.value);
  document.getElementById(`${field.id}-error`).textContent = message;
  field.classList.toggle("is-invalid", Boolean(message));
  field.setAttribute("aria-invalid", message ? "true" : "false");
  if (message) field.setAttribute("aria-describedby", `${field.id}-error`);
  return !message;
}

contactForm.querySelectorAll("input, textarea").forEach((field) => {
  field.addEventListener("blur", () => validateField(field));
});

contactForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const fields = [...contactForm.querySelectorAll("input, textarea")];
  const results = fields.map(validateField);
  const firstInvalid = fields[results.indexOf(false)];
  if (firstInvalid) { firstInvalid.focus(); formStatus.textContent = ""; return; }

  // DEMO ONLY: nothing is sent. A real site must POST the form data to a
  // backend endpoint or a form service (e.g. an API route that sends email).
  formStatus.textContent = "Thanks! This is a demo, so your message was validated but not sent.";
  contactForm.reset();
});

/* ---------- 3D lens assembly (Three.js) ----------
   Concept: a stack of lens-barrel rings. As the visitor scrolls the hero out
   of view, the rings spread apart along the optical axis (an exploded view).
   The mouse tilts the whole assembly. */
function initLensScene() {
  const hero = document.getElementById("top");
  const canvas = document.getElementById("lensCanvas");

  try {
    if (typeof THREE === "undefined" || prefersReducedMotion) throw new Error("3D disabled");

    const isMobile = window.innerWidth < 768;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
    camera.position.set(0, 0, 9);

    // Warm key light plus a cool rim light gives the metal some depth
    scene.add(new THREE.AmbientLight(0xffffff, 0.35));
    const keyLight = new THREE.DirectionalLight(0xffd9a0, 1.2);
    keyLight.position.set(4, 5, 6);
    scene.add(keyLight);
    const rimLight = new THREE.PointLight(0x6fa8ff, 1.5, 30);
    rimLight.position.set(-5, -2, -3);
    scene.add(rimLight);

    const assembly = new THREE.Group();
    scene.add(assembly);

    const ringCount = isMobile ? 4 : 6;
    const ringMaterial = new THREE.MeshStandardMaterial({ color: 0xb9b2a3, metalness: 0.9, roughness: 0.28 });
    const rings = [];
    for (let i = 0; i < ringCount; i++) {
      const radius = 1.9 - i * 0.2;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.1, 24, 80), ringMaterial);
      assembly.add(ring);
      rings.push(ring);
    }

    // Glowing core stands in for the focal point
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 32, 32),
      new THREE.MeshStandardMaterial({ color: 0xe8a33d, emissive: 0xe8a33d, emissiveIntensity: 0.9 })
    );
    assembly.add(core);

    assembly.rotation.set(0.25, -0.6, 0);

    let mouseX = 0, mouseY = 0, scrollProgress = 0, isVisible = true;

    window.addEventListener("pointermove", (event) => {
      mouseX = (event.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (event.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });

    window.addEventListener("scroll", () => {
      scrollProgress = Math.min(window.scrollY / hero.offsetHeight, 1);
    }, { passive: true });

    function resize() {
      const { clientWidth, clientHeight } = canvas.parentElement;
      renderer.setSize(clientWidth, clientHeight, false);
      camera.aspect = clientWidth / clientHeight;
      camera.updateProjectionMatrix();
    }
    window.addEventListener("resize", resize);
    resize();

    // Only render while the hero is on screen
    new IntersectionObserver(([entry]) => { isVisible = entry.isIntersecting; }).observe(hero);

    function render() {
      requestAnimationFrame(render);
      if (!isVisible) return;

      // Spread rings along the z axis as the page scrolls
      const spacing = 0.3 + scrollProgress * 1.4;
      rings.forEach((ring, i) => { ring.position.z = (i - (ringCount - 1) / 2) * spacing; });

      // Ease toward the mouse-driven tilt for smooth motion
      assembly.rotation.y += (-0.6 + mouseX * 0.35 + scrollProgress * 0.8 - assembly.rotation.y) * 0.06;
      assembly.rotation.x += (0.25 + mouseY * 0.2 - assembly.rotation.x) * 0.06;
      renderer.render(scene, camera);
    }
    render();
  } catch (error) {
    // WebGL or Three.js unavailable: show the CSS fallback instead
    hero.classList.add("no-3d");
  }
}

initLensScene();