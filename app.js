// --- CONSTANTS & CONFIG ---
const TOTAL_FRAMES = 215;
const FRAMES_DIR = 'frames/';
const FRAME_PREFIX = 'ezgif-frame-';
const FRAME_EXT = '.jpg';

// Elements
const loader = document.getElementById('loader');
const loaderPercentage = document.getElementById('loader-percentage');
const progressCircle = document.getElementById('progress-circle');
const appContainer = document.getElementById('app');
const canvas = document.getElementById('animation-canvas');
const ctx = canvas.getContext('2d');
const scrollTrigger = document.getElementById('scroll-section-trigger') || document.getElementById('scroll-animation-trigger');

// Preloaded images cache
const images = [];
let loadedCount = 0;

// Progress circle properties
const CIRCUMFERENCE = 2 * Math.PI * 50; // 2 * pi * r (r=50)

// --- IMAGE PRELOADER ---
function preloadImages() {
  return new Promise((resolve) => {
    for (let i = 1; i <= TOTAL_FRAMES; i++) {
      const img = new Image();
      const paddedIndex = String(i).padStart(3, '0');
      img.src = `${FRAMES_DIR}${FRAME_PREFIX}${paddedIndex}${FRAME_EXT}`;
      
      img.onload = () => {
        handleImageLoad(resolve);
      };
      
      img.onerror = () => {
        console.warn(`Failed to load frame: ${paddedIndex}`);
        handleImageLoad(resolve); // Proceed anyway to avoid blocking
      };
      
      images.push(img);
    }
  });
}

function handleImageLoad(resolve) {
  loadedCount++;
  const percentage = Math.floor((loadedCount / TOTAL_FRAMES) * 100);
  
  // Update percentage text
  loaderPercentage.textContent = `${percentage}%`;
  
  // Update SVG progress circle
  const offset = CIRCUMFERENCE - (percentage / 100) * CIRCUMFERENCE;
  progressCircle.style.strokeDashoffset = offset;

  if (loadedCount === TOTAL_FRAMES) {
    resolve();
  }
}

// --- CANVAS SCALING & DRAWING ---
function resizeCanvas() {
  // Set canvas rendering buffer to a fixed 1080p (1920x1080) resolution
  canvas.width = 1920;
  canvas.height = 1080;
  
  // Re-draw current frame after resizing
  drawCurrentFrame();
}

function drawFrame(imageIndex) {
  const img = images[imageIndex];
  if (!img || !img.complete) return;

  // Draw at physical canvas pixel resolution instead of CSS layout resolution
  const canvasWidth = canvas.width;
  const canvasHeight = canvas.height;

  // Clear previous frame
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Re-enable high quality smoothing (needed because changing canvas dimensions resets context states)
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Calculate "cover" scale (similar to background-size: cover)
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = canvasWidth / canvasHeight;

  let drawWidth, drawHeight, offsetX, offsetY;

  if (canvasRatio > imgRatio) {
    // Canvas is wider than image aspect ratio
    drawWidth = canvasWidth;
    drawHeight = canvasWidth / imgRatio;
    offsetX = 0;
    offsetY = (canvasHeight - drawHeight) / 2;
  } else {
    // Canvas is taller than image aspect ratio
    drawHeight = canvasHeight;
    drawWidth = canvasHeight * imgRatio;
    offsetX = (canvasWidth - drawWidth) / 2;
    offsetY = 0;
  }

  // Draw image
  ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);
}

// --- SCROLL ANIMATION CONTROLLER ---
let lastScrollFraction = -1;
let ticking = false;

// Scroll thresholds for the overlay cards
const cardThresholds = [
  { id: 'card-1', start: 0.08, end: 0.26 },
  { id: 'card-2', start: 0.32, end: 0.50 },
  { id: 'card-3', start: 0.56, end: 0.74 },
  { id: 'card-4', start: 0.80, end: 0.96 }
];

function updateDecorations() {
  const scrollY = window.scrollY;
  const viewportHeight = window.innerHeight;
  
  // Fade out distance is exactly 30% of viewport height (0.3)
  const fadeDistance = viewportHeight * 0.3;
  let opacity = 1 - (scrollY / fadeDistance);
  opacity = Math.max(0, Math.min(1, opacity));
  
  // Subtle parallax translation upwards
  const translateY = -scrollY * 0.25;
  
  const decorItems = document.querySelectorAll('.decor-item');
  decorItems.forEach(item => {
    item.style.opacity = opacity;
    
    // Retain horizontal flip for the top-right cluster
    if (item.classList.contains('decor-top-right')) {
      item.style.transform = `translateY(${translateY}px) scaleX(-1)`;
    } else {
      item.style.transform = `translateY(${translateY}px)`;
    }
  });
}

function updateScrollAnimation() {
  // Update floating leaves/strawberries
  updateDecorations();

  const sectionRect = scrollTrigger.getBoundingClientRect();
  const viewportHeight = window.innerHeight;
  
  // Calculate how far the user has scrolled through the sticky section
  const scrollDistance = sectionRect.height - viewportHeight;
  
  let scrollFraction = 0;
  if (sectionRect.top < 0) {
    scrollFraction = Math.abs(sectionRect.top) / scrollDistance;
  }
  
  // Clamp scrollFraction between 0 and 1
  scrollFraction = Math.max(0, Math.min(1, scrollFraction));

  // Update canvas frame if changed
  if (scrollFraction !== lastScrollFraction) {
    lastScrollFraction = scrollFraction;
    
    // Map fraction to frame index
    const frameIndex = Math.floor(scrollFraction * (TOTAL_FRAMES - 1));
    drawFrame(frameIndex);

    // Update active state of overlay cards
    cardThresholds.forEach(card => {
      const el = document.getElementById(card.id);
      if (el) {
        if (scrollFraction >= card.start && scrollFraction <= card.end) {
          el.classList.add('active');
        } else {
          el.classList.remove('active');
        }
      }
    });
  }
  
  ticking = false;
}

function drawCurrentFrame() {
  if (lastScrollFraction === -1) {
    drawFrame(0); // Draw first frame initially
  } else {
    const frameIndex = Math.floor(lastScrollFraction * (TOTAL_FRAMES - 1));
    drawFrame(frameIndex);
  }
}

function handleScroll() {
  if (!ticking) {
    window.requestAnimationFrame(updateScrollAnimation);
    ticking = true;
  }
}

// --- INITIALIZATION ---
async function init() {
  // 1. Preload all images
  await preloadImages();

  // 2. Hide loader & show app container
  loader.classList.add('fade-out');
  appContainer.style.display = 'block';
  
  // Allow loader transition to complete before setting display none
  setTimeout(() => {
    loader.style.display = 'none';
  }, 800);

  // 3. Setup canvas dimensions
  resizeCanvas();

  // 4. Initial draw & position decorations
  drawFrame(0);
  updateDecorations();

  // 5. Event Listeners
  window.addEventListener('resize', () => {
    resizeCanvas();
    updateDecorations();
  });
  window.addEventListener('scroll', handleScroll, { passive: true });
}

// Start application
window.addEventListener('DOMContentLoaded', init);
