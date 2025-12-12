// Sidebar and menu button elements
const sidebar = document.querySelector('.sidebar');
const menuButton = document.querySelector('.menu-button');

document.addEventListener('DOMContentLoaded', function () {
  const loginForm = document.getElementById('loginForm');
  const userAuthElement = document.getElementById('userAuth');
  const userSidebar = document.getElementById('userSidebar'); // Sidebar element for user actions
  const logoutButton = document.getElementById('logoutButton');
  const closeSidebarBtn = document.getElementById('closeSidebarBtn');

  // Ensure navigation sidebar is hidden on initial load
  if (sidebar) {
    sidebar.style.display = 'none';
  }

  // Function to toggle user sidebar visibility
  function toggleUserSidebar() {
    if (userSidebar) {
      userSidebar.classList.toggle('open');
    }
  }

  // Initial render from localStorage, then sync with server and re-render
  function initialRenderFromStorage(){
    const isLoggedIn = localStorage.getItem('isLoggedIn') === 'true';
    updateHeader(isLoggedIn);
  }

  async function syncLoginStatus(){
    try{
      const r = await fetch('/whoami', { credentials: 'include' });
      const j = await r.json();
      const is = !!(j && j.loggedIn);
      localStorage.setItem('isLoggedIn', is ? 'true' : 'false');
      if (is && j.username) localStorage.setItem('username', j.username); else localStorage.removeItem('username');
      updateHeader(is);
    }catch(_){ /* ignore */ }
  }

  // Update header based on login status
  function updateHeader(isLoggedIn) {
    if (isLoggedIn && userAuthElement) {
      userAuthElement.innerHTML =
        '<i id="userIcon" class="fas fa-user-circle" style="font-size:24px;color:#ffcc00; cursor: pointer;"></i>';
      const userIcon = document.getElementById('userIcon');
      if (userIcon) {
        userIcon.addEventListener('click', toggleUserSidebar);
      }
      // Update userSidebar with Account and Log Out buttons
      if (userSidebar) {
        userSidebar.innerHTML = `
          <button id="closeSidebarBtn" class="close-sidebar">X</button>
          <a href="profile.html" class="sidebar-link" style="display:block;padding:16px 32px;color:#FFD600;text-decoration:none;font-weight:500;">Profile</a>
          <a href="orders.html" class="sidebar-link" style="display:block;padding:16px 32px;color:#FFD600;text-decoration:none;font-weight:500;">Your Orders</a>
          <a href="your-events.html" class="sidebar-link" style="display:block;padding:16px 32px;color:#FFD600;text-decoration:none;font-weight:500;">Your Events</a>
          <button class="logout-button" id="logoutButton" style="margin-top:40px;width:100%;padding:16px 32px;color:#FFD600;background:none;border:none;font-weight:600;font-size:1em;text-align:left;cursor:pointer;">Log Out</button>
        `;
        // Attach listeners
        document.getElementById('closeSidebarBtn').addEventListener('click', function () {
          userSidebar.classList.remove('open');
        });
        document.getElementById('logoutButton').addEventListener('click', async function () {
          try { await fetch('/logout', { method: 'POST', credentials: 'include' }); } catch (_) {}
          localStorage.removeItem('isLoggedIn');
          localStorage.removeItem('username');
          userSidebar.classList.remove('open');
          updateHeader(false);
        });
      }
    } else if (userAuthElement) {
      userAuthElement.innerHTML = '<a href="signin.html" id="signInBtn" class="button">Sign In</a>';
      if (userSidebar) {
        userSidebar.innerHTML = '';
      }
    }
  }

  // Handle logout (fallback if button exists initially)
  if (logoutButton) {
    logoutButton.addEventListener('click', async function () {
      try { await fetch('/logout', { method: 'POST', credentials: 'include' }); } catch (_) {}
      localStorage.removeItem('isLoggedIn');
      localStorage.removeItem('username');
      if (userSidebar) userSidebar.classList.remove('open');
      location.reload(); // Refresh page to show the Sign In button
    });
  }

  // Close user sidebar when the close button is clicked (if present initially)
  if (closeSidebarBtn) {
    closeSidebarBtn.addEventListener('click', function () {
      if (userSidebar) userSidebar.classList.remove('open');
    });
  }

  // Initial login status check
  initialRenderFromStorage();
  syncLoginStatus();
});

// Function to show the navigation sidebar (hamburger menu)
function showSidebar() {
  if (sidebar) {
    sidebar.style.display = 'flex';
    createOverlay();
  }
}

// Function to hide the navigation sidebar
function hideSidebar() {
  if (sidebar) {
    sidebar.style.display = 'none';
    removeOverlay();
  }
}

// Toggle navigation sidebar visibility when clicking the menu button
if (menuButton) {
  menuButton.addEventListener('click', function () {
    const isVisible = sidebar.style.display === 'flex';
    if (isVisible) {
      hideSidebar();
    } else {
      showSidebar();
    }
  });
}

// Close navigation sidebar when clicking outside of it
document.addEventListener('click', function (event) {
  if (sidebar && menuButton) {
    const isClickInside = sidebar.contains(event.target) || menuButton.contains(event.target);
    if (!isClickInside && sidebar.style.display === 'flex') {
      hideSidebar();
    }
  }
});

// Helper function to create an overlay
function createOverlay() {
  if (!document.getElementById('overlay')) {
    const overlay = document.createElement('div');
    overlay.id = 'overlay';
    overlay.className = 'overlay';
    document.body.appendChild(overlay);
    overlay.addEventListener('click', hideSidebar);
  }
}

// Helper function to remove the overlay
function removeOverlay() {
  const overlay = document.getElementById('overlay');
  if (overlay) overlay.remove();
}

// Carousel functionality for each section
document.querySelectorAll('.carousel-section').forEach(function (section) {
  let currentIndex = 0;
  let startX = 0;
  let isSwiping = false;
  const container = section.querySelector('.container');
  const items = container ? container.querySelectorAll('.box') : [];
  const totalItems = items.length;

  // Helper function to get the number of visible items
  function getVisibleItems() {
    if (window.innerWidth <= 480) return 2;
    if (window.innerWidth <= 768) return 3;
    return 3.5;
  }

  // Function to move the carousel
  function moveCarousel(direction) {
    if (!container) return;
    const visibleItems = getVisibleItems();
    const maxIndex = Math.max(0, totalItems - visibleItems);
    const itemWidthPercentage = 100 / visibleItems;

    currentIndex = Math.max(0, Math.min(currentIndex + direction, maxIndex));
    container.style.transform = `translateX(${-currentIndex * itemWidthPercentage}%)`;
    updateButtons();
  }

  // Function to update button states (disable/enable)
  function updateButtons() {
    const prevButton = section.querySelector('.carousel-button.prev');
    const nextButton = section.querySelector('.carousel-button.next');
    if (prevButton && nextButton) {
      prevButton.disabled = currentIndex === 0;
      nextButton.disabled = currentIndex === totalItems - getVisibleItems();
    }
  }

  if (!container) return;

  // Event listeners for swipe functionality
  container.addEventListener('touchstart', function (e) {
    startX = e.touches[0].clientX;
    isSwiping = true;
  });

  container.addEventListener('touchmove', function (e) {
    if (!isSwiping) return;
    const currentX = e.touches[0].clientX;
    const deltaX = currentX - startX;

    if (Math.abs(deltaX) > 50) {
      if (deltaX < 0) moveCarousel(1); // Swipe left
      else moveCarousel(-1); // Swipe right
      isSwiping = false;
    }
  });

  container.addEventListener('touchend', function () {
    isSwiping = false;
  });

  // Event listeners for carousel buttons
  const prevButton = section.querySelector('.carousel-button.prev');
  const nextButton = section.querySelector('.carousel-button.next');

  if (prevButton) {
    prevButton.addEventListener('click', function () {
      moveCarousel(-1);
    });
  }

  if (nextButton) {
    nextButton.addEventListener('click', function () {
      moveCarousel(1);
    });
  }

  // Adjust carousel on window resize
  window.addEventListener('resize', function () {
    moveCarousel(0); // Reset the position
    updateButtons();
  });

  // Initial button state update
  updateButtons();
});

/* -------------------------------------------
   INIT (append-only, no changes to existing code)
------------------------------------------- */
function init() {
  // Make the "Home" logo act like a link to the home page
  const logoEl = document.querySelector('.logo');
  if (logoEl) {
    const goHome = () => { window.location.href = '/homepage.html'; }; // absolute path to avoid nested folder 404s
    logoEl.style.cursor = 'pointer';
    logoEl.setAttribute('role', 'link');
    logoEl.setAttribute('tabindex', '0');
    logoEl.addEventListener('click', goHome);
    logoEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goHome(); }
    });
  }

  // Ensure the nav sidebar starts hidden and overlay cleared (uses your existing helpers)
  if (typeof sidebar !== 'undefined' && sidebar) {
    sidebar.style.display = 'none';
  }
  if (typeof removeOverlay === 'function') {
    removeOverlay();
  }

  // ESC closes any open sidebars (nav or user)
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (typeof hideSidebar === 'function') hideSidebar();
      const userSidebarEl = document.getElementById('userSidebar');
      if (userSidebarEl && userSidebarEl.classList.contains('open')) {
        userSidebarEl.classList.remove('open');
      }
    }
  });
}

// Run init safely regardless of when the script loads
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
