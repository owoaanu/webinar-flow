# GFGI Brand UI Guidelines & Design System Reference

This document serves as the master visual identity guide and design system reference for all web applications built for **God First Generation Institute (GFGI)**. Follow these design tokens, typography scales, layout rules, and component patterns strictly to maintain brand consistency.

---

## 1. Typography & Readability (Montserrat + Open Sans)

GFGI applications use modern typography from Google Fonts to achieve a premium, structured, and legible interface.

*   **Heading Font:** `Montserrat` (used for headings, numbers, eyebrow labels, badges, tab buttons, and high-impact UI elements).
*   **Body Font:** `Open Sans` (used for body text, inputs, tables, dropdowns, paragraphs, and functional content).

### Typography Scale & Rules

```html
<!-- Include Google Fonts in HTML Head -->
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600&family=Open+Sans:wght@400;500;600&display=swap" rel="stylesheet">
```

*   **Font Weights:**
    *   `400` (Regular): Default body text.
    *   `500` (Medium): Emphasis, sub-labels, active navigation tabs.
    *   `600` (Semi-bold): Titles and section headings.
*   **Critical Constraint:**
    > [!WARNING]
    > **Never use font weights of `700` (Bold) or above.** The Montserrat and Open Sans typefaces are dense; using 700+ weights creates a clunky, unpolished look. For bold emphasis, stick strictly to `font-weight: 600` for headings and `font-weight: 500` for inline body highlights.

*   **Letter Spacing (Tracking):**
    *   **Large Heading Text (Montserrat):** `-0.015em` to `-0.02em` (Tight).
    *   **Small Labels/Badges (Montserrat):** `0.06em` uppercase (Wide).
    *   **Body Text (Open Sans):** `normal` (Default).

---

## 2. Color System & Semantic Tokens

All applications are styled with a organic, premium **Forest, Sand, and Gold** color palette.

### Brand Primitives (CSS Custom Variables)

```css
:root {
    /* Brand Colors */
    --forest-ground-900: #1B3022; /* Deep Primary Forest Dark */
    --forest-accent-700: #29573a; /* Medium Forest Green */
    --forest-spark-500: #6FBF73;  /* Glowing Forest Green Accent */
    
    --sand-primary-400: #D6C7B1;  /* Primary Warm Sand Light */
    --sand-tint-100: #EDE6DA;     /* Secondary Cream/Sand Tint */
    --sand-tint-050: #F8F4EE;     /* Soft Light Sand Background */
    
    --gold-accent-600: #B38F44;   /* Muted Dark Accent Gold */
    --gold-accent-500: #C5A059;   /* Primary Purpose Gold */
    --gold-accent-400: #D6B679;   /* Muted Light Gold */
    
    --transition-smooth: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    --radius-md: 12px;
    --radius-lg: 16px;
}
```

### Theme Modes

Ensure that components automatically respond to the theme mode. Use the following semantic variables:

#### Dark Mode (Default Theme)

```css
:root {
    --bg-page: #0F1B14;               /* Very deep Forest Black */
    --bg-sidebar: #0A140E;            /* Darkest Forest Black */
    --surface-card: #16241B;          /* Lifted Forest Ground background */
    --surface-card-hover: #1C2D22;    /* Slightly lighter active hover surface */
    --text-primary: #EDE6DA;          /* Warm Sand Tint */
    --text-secondary: #9FAE9C;        /* Muted Green-Gray */
    --text-muted: #6C7A6A;            /* Deep Green-Gray */
    --border-color: rgba(214, 199, 177, 0.10); /* Transparent Sand border */
    --accent: #C5A059;                /* Purpose Gold */
    --success: #6FBF73;               /* Forest Spark */
}
```

#### Light Mode Toggle (`body.light-mode`)

```css
body.light-mode {
    --bg-page: #F8F4EE;               /* Soft Light Sand */
    --bg-sidebar: #1B3022;            /* Deep Forest Ground */
    --surface-card: #FFFFFF;          /* Pure white card surface */
    --surface-card-hover: #F8F4EE;    /* Soft Sand hover state */
    --text-primary: #1B3022;          /* Deep Forest text */
    --text-secondary: #4A5A4E;        /* Dark Muted Green */
    --text-muted: #7C877E;            /* Light Muted Green */
    --border-color: #DEDCD2;          /* Muted Sand border */
    --accent: #C5A059;                /* Purpose Gold */
    --success: #29573a;               /* Medium Forest Accent */
}
```

---

## 3. UI Element Layout & Components

### 3.1 Glassmorphic Cards (`.glass-card`)

Cards should feel premium, floating above the background with fine borders and soft shadows.

```css
.glass-card {
    background: var(--surface-card);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-md);
    box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.15);
    transition: var(--transition-smooth);
}
.glass-card:hover {
    background: var(--surface-card-hover);
    border-color: rgba(217, 199, 177, 0.25);
    transform: translateY(-2px);
}
```

### 3.2 Buttons

Buttons use specific color swaps to match readability requirements in light and dark modes:

```css
.btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.5rem 1.25rem;
    font-family: 'Montserrat', sans-serif;
    font-weight: 500;
    border-radius: var(--radius-md);
    cursor: pointer;
    transition: var(--transition-smooth);
    border: 1px solid transparent;
}

/* Primary Button: Purpose Gold in Dark Mode, Forest Ground in Light Mode */
.btn-primary {
    background: var(--gold-accent-500);
    color: #241A08; /* Dark brown-black for gold readability */
}
.btn-primary:hover {
    background: var(--gold-accent-400);
}
body.light-mode .btn-primary {
    background: var(--forest-ground-900);
    color: var(--sand-tint-100);
}
body.light-mode .btn-primary:hover {
    background: var(--forest-accent-700);
}

/* Outline Button: Sand Border and Gold highlight */
.btn-outline {
    background: transparent;
    border-color: rgba(214, 199, 177, 0.2);
    color: var(--text-primary);
}
.btn-outline:hover {
    border-color: var(--gold-accent-500);
    color: var(--gold-accent-500);
    background: rgba(197, 160, 89, 0.05);
}

/* Glow State (Launch/Action items) */
.btn-glow {
    animation: goldGlow 2s infinite;
}
@keyframes goldGlow {
    0% { box-shadow: 0 0 0 0 rgba(197, 160, 89, 0.4); }
    70% { box-shadow: 0 0 0 10px rgba(197, 160, 89, 0); }
    100% { box-shadow: 0 0 0 0 rgba(197, 160, 89, 0); }
}
```

### 3.3 Warning Banners (`.sent-warning-banner`)

For read-only states (e.g. sent campaigns, locked records), use a scrolling marquee banner instead of static labels.

```html
<div class="sent-warning-banner">
    <marquee scrollamount="5">
        <i class="ti ti-alert-triangle"></i> This record is locked and can no longer be edited.
    </marquee>
</div>
```

```css
.sent-warning-banner {
    background: rgba(197, 160, 89, 0.08);
    border: 1px solid rgba(197, 160, 89, 0.3);
    border-radius: var(--radius-md);
    padding: 0.5rem 1rem;
    color: var(--gold-accent-500);
    font-family: 'Montserrat', sans-serif;
    font-weight: 600;
    font-size: 0.875rem;
    overflow: hidden;
}
.sent-warning-banner marquee {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}
```

---

## 4. Iconography Standards (Tabler Icons)

Always use **Tabler Icons** to handle all system actions. Do not mix other icon packs.

*   **Library Link:**
    `<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css">`
*   **Usage Pattern:** Use the standard `ti ti-[icon-name]` CSS class.
    *   *Mail/Email:* `ti ti-mail`
    *   *Workspace/Edit:* `ti ti-edit`
    *   *Upload:* `ti ti-upload`
    *   *Warning:* `ti ti-alert-triangle`
    *   *Settings:* `ti ti-settings`
    *   *Launch:* `ti ti-rocket`

---

## 5. UI Feedback & Notifications (Simple Notify)

Never use basic browser `alert()` or `confirm()` popups. Standardize on **Simple Notify** for all toast configurations.

*   **Library Links:**
    ```html
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/simple-notify@1.0.4/dist/simple-notify.css" />
    <script src="https://cdn.jsdelivr.net/npm/simple-notify@1.0.4/dist/simple-notify.js"></script>
    ```
*   **Wrapper Implementation:**
    ```javascript
    function showNotify(status, title, text) {
        new Notify({
            status: status, // 'success', 'error', 'warning', 'info'
            title: title,
            text: text,
            effect: 'fade',
            speed: 300,
            showIcon: true,
            showCloseButton: true,
            autoclose: true,
            autotime: 3500,
            position: 'right bottom',
            gap: 15,
            distance: 15
        });
    }
    ```

---

## 6. Brand Emblem & Assets

*   **Favicon:** Standardize the browser tab icon to `[emblem-only] logo.png`.
    ```html
    <link rel="icon" type="image/png" href="[emblem-only] logo.png">
    ```
*   **Emblem Container Rules:** When placing the brand logo, frame it in a clean container that limits its scaling and conforms to borders instead of stretching or floating.
    ```css
    .brand-logo-container {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 42px;
        height: 42px;
        border-radius: var(--radius-md);
        border: 1px solid var(--border-color);
        overflow: hidden;
    }
    .brand-logo-container img {
        width: 100%;
        height: 100%;
        object-fit: contain;
    }
    ```
