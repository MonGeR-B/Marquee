import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Flip } from "gsap/Flip";
import Lenis from "lenis";

document.addEventListener("DOMContentLoaded", () => {
    gsap.registerPlugin(ScrollTrigger, Flip);

    // Initialize Lenis smooth scroll
    const lenis = new Lenis();
    lenis.on("scroll", ScrollTrigger.update);
    
    gsap.ticker.add((time) => {
        lenis.raf(time * 1000);
    });
    
    gsap.ticker.lagSmoothing(0);

    // Get theme colors
    const lightColor = getComputedStyle(document.documentElement)
        .getPropertyValue("--light")
        .trim();

    const darkColor = getComputedStyle(document.documentElement)
        .getPropertyValue("--dark")
        .trim();

    function interpolateColor(color1, color2, factor) {
        return gsap.utils.interpolate(color1, color2, factor);
    }

    // ========== MARQUEE SECTION ==========
    // Animate marquee images on scroll
    gsap.to(".marquee-images", {
        scrollTrigger: {
            trigger: ".marquee",
            start: "top bottom",
            end: "top top",
            scrub: 1,
            onUpdate: (self) => {
                const progress = self.progress;
                const xPosition = -75 + progress * 25;
                gsap.set(".marquee-images", {
                    x: `${xPosition}%`,
                });
            },
        },
    });

    // ========== PINNED IMAGE CLONE ==========
    let pinnedMarqueeImgClone = null;
    let isImgCloneActive = false;

    function createPinnedMarqueeImgClone() {
        if (isImgCloneActive) return;

        const originalMarqueeImg = document.querySelector(".marquee-img.pin img");
        const rect = originalMarqueeImg.getBoundingClientRect();
        const centerX = rect.left + rect.width / 2;
        const centerY = rect.top + rect.height / 2;

        pinnedMarqueeImgClone = originalMarqueeImg.cloneNode(true);

        gsap.set(pinnedMarqueeImgClone, {
            position: "fixed",
            left: centerX - originalMarqueeImg.offsetWidth / 2 + "px",
            top: centerY - originalMarqueeImg.offsetHeight / 2 + "px",
            width: originalMarqueeImg.offsetWidth + "px",
            height: originalMarqueeImg.offsetHeight + "px",
            transform: "rotate(-5deg)",
            transformOrigin: "center center",
            pointerEvents: "none",
            willChange: "transform",
            zIndex: 200,
        });

        document.body.appendChild(pinnedMarqueeImgClone);
        gsap.set(originalMarqueeImg, { opacity: 0 });
        isImgCloneActive = true;
    }

    function removePinnedMarqueeImgClone() {
        if (!isImgCloneActive) return;
        if (pinnedMarqueeImgClone) {
            pinnedMarqueeImgClone.remove();
            pinnedMarqueeImgClone = null;
        }
        const originalMarqueeImg = document.querySelector(".marquee-img.pin img");
        gsap.set(originalMarqueeImg, { opacity: 1 });
        isImgCloneActive = false;
    }

    // Create clone when marquee reaches top
    ScrollTrigger.create({
        trigger: ".marquee",
        start: "top top",
        onEnter: createPinnedMarqueeImgClone,
        onEnterBack: createPinnedMarqueeImgClone,
        onLeaveBack: removePinnedMarqueeImgClone,
    });

    // ========== IMAGE EXPANSION PHASE ==========
    // This expands the pinned image to 100% and changes background color
    let flipAnimation = null;

    ScrollTrigger.create({
        trigger: ".horizontal-scroll",
        start: "top bottom",
        end: "top top",
        scrub: 1,
        onEnter: () => {
            // Ensure clone exists
            if (!pinnedMarqueeImgClone) {
                createPinnedMarqueeImgClone();
            }

            // Create Flip animation to expand image
            if (pinnedMarqueeImgClone && !flipAnimation) {
                const state = Flip.getState(pinnedMarqueeImgClone);
                
                gsap.set(pinnedMarqueeImgClone, {
                    position: "fixed",
                    left: 0,
                    top: 0,
                    width: "100vw",
                    height: "100vh",
                    transform: "rotate(0deg)",
                    zIndex: 200,
                });

                flipAnimation = Flip.from(state, {
                    paused: true,
                    duration: 1,
                    ease: "power2.inOut",
                });
            }
        },
        onUpdate: (self) => {
            const progress = self.progress;
            
            // Animate background color
            const newBgColor = interpolateColor(lightColor, darkColor, progress);
            gsap.set(".container", { backgroundColor: newBgColor });

            // Progress the Flip animation
            if (flipAnimation) {
                flipAnimation.progress(progress);
            }
        },
        onLeaveBack: () => {
            // Reset when scrolling back up
            if (flipAnimation) {
                flipAnimation.progress(0);
                flipAnimation.kill();
                flipAnimation = null;
            }
            gsap.set(".container", { backgroundColor: lightColor });
        },
    });

    // ========== HORIZONTAL SCROLL PHASE ==========
    // This handles the horizontal scrolling of slides AFTER image expansion
    // Initially hide the horizontal section
    gsap.set(".horizontal-scroll", { opacity: 0 });

    ScrollTrigger.create({
        trigger: ".horizontal-scroll",
        start: "top top",
        end: () => `+=${window.innerWidth * 2}`, // Scroll distance for 2 slides
        pin: true,
        scrub: 1,
        onUpdate: (self) => {
            const progress = self.progress;
            
            // Delay horizontal scroll start to let image exit first
            // Horizontal content stays at 0% until progress reaches 0.3 (30%)
            // Then moves from 0% to -100% during progress 0.3 to 1.0
            const delayStart = 0.3;
            const contentProgress = Math.max(0, (progress - delayStart) / (1 - delayStart));
            const contentX = -100 * contentProgress;
            gsap.set(".horizontal-content", {
                x: `${contentX}%`
            });

            // Fade in horizontal section as pinned image exits
            // Fades from 0 to 1 during the first 30% of scroll (while image is exiting)
            const fadeInProgress = Math.min(1, progress / 0.3);
            gsap.set(".horizontal-scroll", {
                opacity: fadeInProgress
            });

            // Fade in outro-content when horizontal scroll reaches 50%
            // Fades from 0 to 1 during progress 0.5 to 1.0
            const outroFadeStart = 0.5;
            const outroFadeProgress = Math.max(0, Math.min(1, (progress - outroFadeStart) / (1 - outroFadeStart)));
            gsap.set(".outro-content", {
                opacity: outroFadeProgress
            });

            // Move the expanded image out to the left FASTER as horizontal scroll starts
            // This prevents overlapping and creates a clean transition
            if (pinnedMarqueeImgClone) {
                // Moves faster (by 4x progress) to quickly exit viewport
                const imgMove = -100 * (progress * 4);
                const imgX = Math.max(-150, imgMove); // Limit to -150% so it doesn't go too far
                // Keep opacity at 1 until mostly off screen (70% of movement)
                const opacityFade = Math.max(0, 1 - Math.max(0, progress - 0.7) / 0.3);
                gsap.set(pinnedMarqueeImgClone, {
                    xPercent: imgX,
                    opacity: opacityFade // Only fade in the last 30% of its movement
                });
            }
        },
        onLeave: () => {
            // Don't remove the clone - just let it stay off-screen
            // This allows smooth reverse scrolling
        },
        onEnterBack: () => {
            // When scrolling back, ensure the cloned image exists and is properly positioned
            if (!pinnedMarqueeImgClone) {
                createPinnedMarqueeImgClone();
                gsap.set(pinnedMarqueeImgClone, {
                    position: "fixed",
                    left: 0,
                    top: 0,
                    width: "100vw",
                    height: "100vh",
                    transform: "rotate(0deg)",
                    zIndex: 200,
                });
            }
            // Reset horizontal section opacity for reverse scroll
            gsap.set(".horizontal-scroll", { opacity: 0 });
            // Reset outro-content opacity when scrolling back
            gsap.set(".outro-content", { opacity: 0 });
        }
    });
});