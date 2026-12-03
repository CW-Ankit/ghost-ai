# Issue 01: Clerk theme should match Ghost AI project colors

## Summary

Update the Clerk authentication UI theme so it uses the Ghost AI dark workspace palette and feels consistent with the app.

## Background

Ghost AI is a dark-only application with a technical workspace aesthetic. Clerk's default auth pages currently do not match the project's near-black surfaces, vivid accents, or typography style.

## Requirements

- Apply the Ghost AI dark theme to all Clerk pages (sign in, sign up, forgot password, email verification, etc.)
- Use project color tokens rather than Clerk defaults:
  - background: `--bg-base`
  - surface: `--bg-surface`, `--bg-elevated`
  - text primary: `--text-primary`
  - text secondary/muted: `--text-secondary`, `--text-muted`
  - border: `--border-default`
  - accent: `--accent-primary`
  - error/success if needed: `--state-error`, `--state-success`
- Keep the auth UI visually aligned with the rest of the app:
  - dark surfaces
  - subtle borders
  - brand accent for buttons and links
  - matching font families if possible (`--font-geist-sans` and `--font-geist-mono`)

## Acceptance Criteria

- Clerk pages render with the Ghost AI dark theme
- No light backgrounds or default Clerk blue surfaces appear
- Buttons and interactive elements use the project accent colors
- Text and form fields use the app's defined text roles
- The auth flow feels visually integrated with the rest of the workspace

---

## Implementation Notes
# Customizing Clerk

Clerk provides multiple layers of UI customization, along with tools for tailoring navigation menus, email and SMS templates, and localized content. This guide provides an overview of all available customization options and helps you determine which approach best fits your application.

## Customization layers

> Native applications (iOS and Android) use their own theming and customization system. They use [`ClerkTheme`](https://clerk.com/docs/guides/customizing-clerk/clerk-theme.md) to control the appearance of Clerk views, allowing you to customize colors, fonts, and other design properties for a consistent visual experience across all screens.

Clerk offers a flexible, layered approach to UI customization. Whether you just want to adjust colors and variables or build a fully custom experience using Clerk's headless APIs, you can choose the level of control that fits your needs.

This section will help you select the right customization layer for your application.

### Themes

Clerk provides several [`prebuilt themes`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md), including a [`shadcn theme`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md#shadcn-theme) that adapts Clerk's prebuilt components to match your `shadcn` styling. All themes are defined through the `appearance` prop and can be packaged as standalone, shareable theme files. Use themes if you want consistent styling across teams or applications, or when one of Clerk's prebuilt themes already aligns with your brand.

### The `appearance` prop

The [`appearance prop`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/overview.md) controls customization of Clerk's prebuilt components. The value of the `appearance` prop is also the basis of a [`Clerk theme`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md).

#### Variables

[`Variables`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/variables.md) let you customize colors and core design tokens within Clerk's prebuilt components. Choose this option if you like the default UI but only need to make small visual changes.

### Bring your own CSS

Clerk assigns stable CSS classes to most elements, allowing you to style them from your own stylesheet, or by using `appearance.elements` to apply additional classes and styles. For full control over the look of Clerk's prebuilt components, use the built-in `simple` theme together with your own custom CSS. For more details, see the [`Bring your own CSS`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/bring-your-own-css.md) guide.

### Build your own UI

Clerk provides low-level primitives that wrap the same API endpoints used to create Clerk's prebuilt components. These primitives allow you to build fully custom user interfaces from scratch. Prebuilt components are recommended when possible to benefit from ongoing updates and reduced maintenance, but Clerk's APIs and guides are available if you need to [build your own UI](https://clerk.com/docs/guides/development/custom-flows/overview.md).

## Other customization options

### Theme editor

[Clerk's theme editor](https://clerk.com/components/theme-editor){{ target: '_blank' }} is an interactive tool that lets you preview and test different Clerk themes across a selection of prebuilt components. It provides a quick way to experiment with styling options and see how each theme affects the component UI in real time.

### Custom menu items

Clerk's navigation components support adding custom menu items. This allows you to extend the default navigation options with additional custom pages and external links, or adjust the order of existing menu items to better fit your workflow and user experience. This feature is available for the following components:

- [`OrganizationProfile`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/organization-profile.md)
- [`UserButton`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-button.md)
- [`UserProfile`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-profile.md)

### Email and SMS templates

Clerk provides a templating system that allows you to customize the content and styling of email and SMS messages sent to your users. This template editor can also be useful for translating content to different languages or tailoring messages to better fit your brand. For more details, refer to the [Email and SMS templates](https://clerk.com/docs/guides/customizing-clerk/email-sms-templates.md) guide

### Localization

Clerk's prebuilt components support localization through the [`localization` prop](https://clerk.com/docs/guides/customizing-clerk/localization.md). This prop lets you override any text string in any component, allowing you to translate UI text for your users or adjust wording to better match your application's brand.
# Appearance prop

Customizing the appearance of Clerk components is a powerful way to make your application look and feel unique. Clerk provides a way to customize the appearance of its components using the `appearance` prop.

The `appearance` prop can be used to share styles across every component, or applied individually to any of the Clerk components. When using it for global styling, the prop is available wherever you initialize the Clerk integration. For most SDKs, this means applying it to the [`<ClerkProvider>`](https://clerk.com/docs/nextjs/reference/components/clerk-provider.md) component, while in others, it's configured through the SDK's Clerk integration or plugin.

This applies to all of the React-based packages, like [`Next.js`](https://clerk.com/docs/nextjs/getting-started/quickstart.md), as well as [`the pure JavaScript ClerkJS package`](https://clerk.com/docs/reference/javascript/overview.md).

## Properties

The `appearance` prop accepts the following properties:

| Name          | Type                      | Description                                                                                                                                                                                                                                                                                        |
| ------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| theme?        | BaseTheme | BaseTheme[] | A theme used as the base theme for the components. For more information, see Themes.                                                                                                                                                                                                               |
| options?      | Options                   | Configuration options that affect the layout of the components, allowing customizations that are hard to implement with just CSS. For more information, see Options.                                                                                                                               |
| variables?    | Variables                 | General theme overrides. This styles will be merged with our base theme. Can override global styles like colors, fonts, etc. For more information, see Variables.                                                                                                                                  |
| elements?     | Elements                  | Fine-grained theme overrides. Useful when you want to style specific elements or elements that are under a specific state. For more information, see the Customize elements of a Clerk component section.                                                                                          |
| captcha?      | Captcha                   | Configuration options that affect the appearance of the CAPTCHA widget. For more information, see the dedicated guide.                                                                                                                                                                             |
| cssLayerName? | string                    | The name of the CSS layer for Clerk component styles. This is useful for advanced CSS customization, allowing you to control the cascade and prevent style conflicts by isolating Clerk's styles within a specific layer. For more information on CSS layers, see the MDN documentation on @layer. |

## Using a prebuilt theme

Clerk offers a set of prebuilt themes that can be used to quickly style Clerk components. See the [`Themes`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md) docs for more information.

## Customize the layout

The `options` property is used to adjust the layout of the [`<SignIn/>`](https://clerk.com/docs/nextjs/reference/components/authentication/sign-in.md) and [`<SignUp/>`](https://clerk.com/docs/nextjs/reference/components/authentication/sign-up.md) components, as well as set important links to your support, terms, and privacy pages. See the [`Options`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/options.md) docs for more information.

## Customize the base theme

The `variables` property is used to adjust the general styles of a component's base theme, like colors, backgrounds, and typography. See the [`Variables`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/variables.md) docs for more information.

## Customize elements of a Clerk component

The `elements` property lets you apply custom styles to the underlying DOM elements of Clerk's prebuilt components. See the [`Bring your own CSS`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/bring-your-own-css.md) docs for more information.

## Next steps

Here are a few resources you can utilize to customize your Clerk components further:

- [Localization](https://clerk.com/docs/guides/customizing-clerk/localization.md): Learn how to localize your Clerk components.
- [Customize layouts](https://clerk.com/docs/guides/customizing-clerk/appearance-prop/options.md): Learn how to change the layout and links of your&#x20;
# Options prop

The `options` property can be used to change the layout of the [`<SignIn/>`](https://clerk.com/docs/nextjs/reference/components/authentication/sign-in.md) and [`<SignUp/>`](https://clerk.com/docs/nextjs/reference/components/authentication/sign-up.md) components, as well as set important links to your support, terms, and privacy pages.

## Properties

| Name                                   | Type                                    | Description                                                                                                                                                                                                                                                                    |
| -------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| animations                             | boolean                                 | Whether to enable animations inside the components. Defaults to true.                                                                                                                                                                                                          |
| helpPageUrl                            | string                                  | The URL to your help page.                                                                                                                                                                                                                                                     |
| logoImageUrl                           | string                                  | The URL to your logo image. By default, the components will use the logo you've set in the Clerk Dashboard. This option is helpful when you need to display different logos for different themes, for example: white logo on dark themes, black logo on light themes.          |
| logoLinkUrl                            | string                                  | Controls where the browser will redirect to after the user clicks the application logo. If a URL is provided, it will be used as the href of the link. If a value is not passed in, the components will use the Home URL as set in the Clerk Dashboard. Defaults to undefined. |
| logoPlacement                          | 'inside' | 'outside'                   | The placement of your logo. Defaults to 'inside'.                                                                                                                                                                                                                              |
| privacyPageUrl                         | string                                  | The URL to your privacy page.                                                                                                                                                                                                                                                  |
| shimmer                                | boolean                                 | This option enables the shimmer animation for the avatars of <UserButton /> and <OrganizationSwitcher />. Defaults to true.                                                                                                                                                  |
| showOptionalFields                     | boolean                                 | Whether to show optional fields on the sign in and sign up forms. Defaults to false.                                                                                                                                                                                           |
| socialButtonsPlacement                 | 'bottom' | 'top'                       | The placement of your social buttons. Defaults to 'top'.                                                                                                                                                                                                                       |
| socialButtonsVariant                   | 'blockButton' | 'iconButton' | 'auto' | The variant of your social buttons. By default, the components will use blockButton if you have less than 3 social providers enabled, otherwise iconButton will be used.                                                                                                       |
| termsPageUrl                           | string                                  | The URL to your terms page.                                                                                                                                                                                                                                                    |
| unsafe\_disableDevelopmentModeWarnings | boolean                                 | Whether development warnings show up in development mode. Only enable this if you want to preview how the components will look in production.                                                                                                                                  |

## Usage

Pass the `appearance` prop to the [`<ClerkProvider>`](https://clerk.com/docs/nextjs/reference/components/clerk-provider.md) component. The `appearance` prop accepts the `options` property, which can be used to apply different changes to the widget.

```tsx {{ mark: [[3, 7]] }}
<ClerkProvider
  appearance={{
    options: {
      socialButtonsPlacement: 'bottom',
      socialButtonsVariant: 'iconButton',
      termsPageUrl: 'https://clerk.com/terms',
    },
  }}
>
  {/* ... */}
</ClerkProvider>
```
# Themes

Clerk currently offers [`six prebuilt themes`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md#available-themes) for you to customize the overall appearance of your Clerk application.

## Installation

1. To get started, install the `@clerk/ui` package.

   ```npm
   npm install @clerk/ui
   ```
2. To use a theme, import it from `@clerk/ui` and apply it using the [`appearance prop`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/overview.md).

## Usage

You can apply themes at **different levels** depending on your needs:

- Across all Clerk components
- All instances of a Clerk component
- A single Clerk component

For more customization options, refer to the [`Advanced usage`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md#advanced-usage) section.

### Apply a theme to all Clerk components

To apply a theme to all Clerk components, pass the `appearance` prop to the [`<ClerkProvider>`](https://clerk.com/docs/nextjs/reference/components/clerk-provider.md) component. The `appearance` prop accepts the property `theme`, which can be set to a theme.

In the following example, the "Dark" theme is applied to all Clerk components.

```tsx {{ prettier: false, mark: [1, [4, 6]] }}
 import { dark } from '@clerk/ui/themes'

 <ClerkProvider
  appearance={{
     theme: dark,
   }}
 >
   {/* ... */}
 </ClerkProvider>
```

### Apply a theme to all instances of a Clerk component

To apply a theme to all instances of a Clerk component, you can pass the name of the Clerk component itself to the `appearance` prop.

In the following example, the "Neobrutalism" theme is applied to all instances of the [`<SignIn />`](https://clerk.com/docs/nextjs/reference/components/authentication/sign-in.md) component.

```tsx {{ prettier: false, mark: [1, [4, 7]] }}
import { dark, neobrutalism } from '@clerk/ui/themes'

<ClerkProvider
  appearance={{
    theme: dark,
    signIn: { theme: neobrutalism },
  }}
>
  {/* ... */}
</ClerkProvider>
```

### Apply a theme to a single Clerk component

To apply a theme to a single Clerk component, pass the `theme` property to the `appearance` prop of the Clerk component.

In the following example, the "Dark" theme is applied to the [`<SignIn />`](https://clerk.com/docs/nextjs/reference/components/authentication/sign-in.md) component.

```tsx {{ mark: [[2, 4]] }}
<SignIn
  appearance={{
    theme: dark,
  }}
/>
```

## Advanced usage

### Apply multiple themes

You can also stack themes by passing an array of themes to the `theme` property of the `appearance` prop. The themes will be applied in the order they are listed. If styles overlap, the last defined theme will take precedence.

In the following example, the "Dark" theme is applied first, then the "Neobrutalism" theme is applied on top of it.

```tsx {{ prettier: false, mark: [1, [4, 6]] }}
 import { dark, neobrutalism } from '@clerk/ui/themes'

 <ClerkProvider
   appearance={{
     theme: [dark, neobrutalism],
   }}
 >
   {/* ... */}
 </ClerkProvider>
```

### Customize a theme using variables

You can customize a theme by passing an object of variables to the `variables` property of the `appearance` prop. The `variables` property is used to adjust the general styles of the component's base theme, like colors, backgrounds, typography.

> For a list of all of the variables you can customize, and for more examples on how to use the `variables` property, see the [`Variables`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/variables.md) docs.

In the following example, the primary color of the themes are customized.

```tsx {{ prettier: false, mark: [1, [4, 11]] }}
import { dark, neobrutalism, shadesOfPurple } from '@clerk/ui/themes'

<ClerkProvider
  appearance={{
    theme: [dark, neobrutalism],
    variables: { colorPrimary: 'blue' },
    signIn: {
      theme: [shadesOfPurple],
      variables: { colorPrimary: 'green' },
    },
  }}
>
  {/* ... */}
</ClerkProvider>
```

## Available themes

Clerk provides six prebuilt themes:

- [`The default theme`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md#default-theme)
- [`The "Simple" theme`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md#simple-theme)
- [`The "shadcn" theme`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md#shadcn-theme)
- [`The "Dark" theme`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md#dark-theme)
- [`The "Shades of Purple" theme`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md#shades-of-purple-theme)
- [`The "Neobrutalism" theme`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/themes.md#neobrutalism-theme)

To explore how each theme looks before integrating it into your application, use the [Clerk's theme editor](https://clerk.com/components/theme-editor), which lets you preview and experiment with themes in real time.

### Default theme

Applied by default when no other theme is provided. The default theme supports both light and dark modes, with light mode displaying by default unless a `color-scheme` is defined. To enable dark mode support, you need to set the `color-scheme` property in your `global.css` file.

To enable both light and dark mode support (which will respect system preferences), set `color-scheme` to `light dark`:

```css {{ filename: 'global.css' }}
:root {
  color-scheme: light dark;
}
```

You can also control dark mode via a class, data attribute, or media query by specifying `color-scheme: dark` in your `global.css` file:

```css {{ filename: 'global.css' }}
:root {
  color-scheme: light;
}

/* Using a class */
.dark {
  color-scheme: dark;
}

/* Using a data attribute */
[data-theme='dark'] {
  color-scheme: dark;
}

/* Using a media query (respects system preferences) */
@media (prefers-color-scheme: dark) {
  :root {
    color-scheme: dark;
  }
}
```

### "Simple" theme

This theme is a stripped down "Default" theme that removes some more advanced styling techniques, making it easier to apply your own custom styles.

To use the simple theme, set `theme` to `simple`:

```tsx {{ prettier: false, mark: ['simple'] }}
<ClerkProvider
  appearance={{
    theme: 'simple',
  }}
/>
```

<div style="{padding: "1rem 0"}"></div>

### "shadcn" theme

To use the shadcn theme, set `theme` to `shadcn`:

```tsx {{ prettier: false, mark: ['shadcn'] }}
import { shadcn } from '@clerk/ui/themes'

<ClerkProvider
  appearance={{
    theme: shadcn,
  }}
/>
```

> This theme is compatible with Tailwind CSS v4 usage. If you need support for Tailwind CSS v3, pass the shadcn variables manually to your `<ClerkProvider />`'s [`variables`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/variables.md) object.

When using the [shadcn/ui](https://ui.shadcn.com/) library, you can use the `shadcn` theme to apply the shadcn/ui styles to your Clerk components. This will adapt to both light and dark mode automatically.

> It's recommended to also import the `shadcn.css` file within your `global.css` file. Tailwind scans source files as plain text to detect which classes to generate - classes that only exist in external configurations won't be included in the final CSS.
>
> ```css
> @import 'tailwindcss';
> @import '@clerk/ui/themes/shadcn.css';
> ```

### "Dark" theme

To use the dark theme, set `theme` to `dark`:

```tsx {{ prettier: false, mark: ['dark'] }}
import { dark } from '@clerk/ui/themes'

<ClerkProvider
  appearance={{
    theme: dark,
  }}
/>
```

<div style="{padding: "1rem 0", filter: "drop-shadow(rgba(0, 0, 0, 0.16) 0px 12px 24px)"}"></div>

### "Shades of purple" theme

To use the shades of purple theme, set `theme` to `shadesOfPurple`:

```tsx {{ prettier: false, mark: ['shadesOfPurple'] }}
import { shadesOfPurple } from '@clerk/ui/themes'

<ClerkProvider
  appearance={{
    theme: shadesOfPurple,
  }}
/>
```

<div style="{padding: "1rem 0", filter: "drop-shadow(rgba(0, 0, 0, 0.16) 0px 12px 24px)"}"></div>

### "Neobrutalism" theme

To use the neobrutalism theme, set `theme` to `neobrutalism`:

```tsx {{ prettier: false, mark: ['neobrutalism'] }}
import { neobrutalism } from '@clerk/ui/themes'

<ClerkProvider
  appearance={{
    theme: neobrutalism,
  }}
/>
```

<div style="{padding: "1rem 0", filter: "drop-shadow(rgba(0, 0, 0, 0.16) 0px 12px 24px)"}"></div>
# Variables prop

The `variables` property is used to adjust the general styles of the component's base theme, like colors, backgrounds, and typography.

## Properties

| Name                   | Type                                                                    | Description                                                                                                                                                                                                            |
| ---------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| colorPrimary           | string                                                                  | The primary color used throughout the components. CSS variable: --clerk-color-primary                                                                                                                                  |
| colorDanger            | string                                                                  | The color used for error states. CSS variable: --clerk-color-danger                                                                                                                                                    |
| colorSuccess           | string                                                                  | The color used for success states. CSS variable: --clerk-color-success                                                                                                                                                 |
| colorWarning           | string                                                                  | The color used for warning states. CSS variable: --clerk-color-warning                                                                                                                                                 |
| colorNeutral           | string                                                                  | The color that will be used for all to generate the neutral shades the components use. This option applies to borders, backgrounds for hovered elements, hovered dropdown options. CSS variable: --clerk-color-neutral |
| colorForeground        | string                                                                  | The color used for text. CSS variable: --clerk-color-foreground                                                                                                                                                        |
| colorPrimaryForeground | string                                                                  | The color used for text on the primary background. CSS variable: --clerk-color-primary-foreground                                                                                                                      |
| colorMutedForeground   | string                                                                  | The color used for secondary text. CSS variable: --clerk-color-muted-foreground                                                                                                                                        |
| colorMuted             | string                                                                  | The color used for muted backgrounds. CSS variable: --clerk-color-muted                                                                                                                                                |
| colorBackground        | string                                                                  | The background color for the card container. CSS variable: --clerk-color-background                                                                                                                                    |
| colorInputForeground   | string                                                                  | The color used for text in input fields. CSS variable: --clerk-color-input-foreground                                                                                                                                  |
| colorInput             | string                                                                  | The background color used for input fields. CSS variable: --clerk-color-input                                                                                                                                          |
| colorShimmer           | string                                                                  | The color of the avatar shimmer. CSS variable: --clerk-color-shimmer                                                                                                                                                   |
| colorRing              | string                                                                  | The color of the ring when an interactive element is focused. CSS variable: --clerk-color-ring                                                                                                                         |
| colorShadow            | string                                                                  | The base shadow color used in the components. CSS variable: --clerk-color-shadow                                                                                                                                       |
| colorBorder            | string                                                                  | The base border color used in the components. CSS variable: --clerk-color-border                                                                                                                                       |
| colorModalBackdrop     | string                                                                  | The background color of the modal backdrop. CSS variable: --clerk-color-modal-backdrop                                                                                                                                 |
| fontFamily             | string                                                                  | The font family used throughout the components. By default, it is set to inherit. CSS variable: --clerk-font-family                                                                                                    |
| fontFamilyButtons      | string                                                                  | The font family used for buttons. By default, it is set to inherit. CSS variable: --clerk-font-family-buttons                                                                                                          |
| fontSize               | string | {xs: string, sm: string, md: string, lg: string, xl: string} | The font size used throughout the components. By default, this is set to 0.8125rem. CSS variable: --clerk-font-size                                                                                                    |
| fontWeight             | {normal: number, medium: number, semibold: number, bold: number}       | The font weight used throughout the components. By default, this is set to {normal: 400, medium: 500, semibold: 600, bold: 700}. CSS variable: --clerk-font-weight                                                    |
| borderRadius           | string                                                                  | The border radius used throughout the components. By default, this is set to 0.375rem. CSS variable: --clerk-border-radius                                                                                             |
| spacing                | string                                                                  | The spacing unit used throughout the components. By default, this is set to 1rem. CSS variable: --clerk-spacing                                                                                                        |

### Deprecated properties  {{ toc: false }}

The following properties are deprecated as of 2025-07-15 and will be removed in the next major version of Clerk.

- `colorText` (use `colorForeground` instead)
- `colorTextOnPrimaryBackground` (use `colorPrimaryForeground` instead)
- `colorTextSecondary` (use `colorMutedForeground` instead)
- `spacingUnit` (use `spacing` instead)
- `colorInputText` (use `colorInputForeground` instead)
- `colorInputBackground` (use `colorInput` instead)

## Usage

You can customize Clerk components by passing an object of variables to the `variables` property of the [`appearance`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/overview.md) prop.

> [!NOTE browser-compatibility-considerations]
> **Browser Compatibility Considerations**
>
> Clerk's theming system uses modern CSS features like [`color-mix()`](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value/color-mix) and [relative color syntax](https://developer.mozilla.org/en-US/docs/Web/CSS/CSS_colors/Relative_colors) to automatically generate color variations from your base colors. These features require:
>
> - **`color-mix()`**: Chrome 111+, Firefox 113+, Safari 16.2+
> - **Relative color syntax**: Chrome 119+, Firefox 120+, Safari 16.4+
>
> For broader browser support, when using the `variables` prop, **use direct color values** (e.g. `colorPrimary: '#6c47ff'`) instead of CSS variables or modern color functions.

### Apply `variables` to all Clerk components

To apply `variables` to all Clerk components, pass the `appearance` prop to the [`<ClerkProvider>`](https://clerk.com/docs/nextjs/reference/components/clerk-provider.md) component. The `appearance` prop accepts the property `variables`.

In the following example, the primary color is set to blue and the text color is set to black. Since these styles are applied to the SDK's Clerk integration, which wraps the entire application, they will be applied to all Clerk components that use the primary or text color.

```tsx {{ mark: [[3, 6]] }}
<ClerkProvider
  appearance={{
    variables: {
      colorPrimary: '#0000ff', // blue
      colorForeground: '#000000', // black
    },
  }}
>
  {/* ... */}
</ClerkProvider>
```

### Apply `variables` to all instances of a Clerk component

To customize all instances of a Clerk component, you can pass the name of the Clerk component itself to the `appearance` prop.

In the following example, the primary color is set to blue and the text color is set to black for all instances of the [`<SignIn />`](https://clerk.com/docs/nextjs/reference/components/authentication/sign-in.md) component.

```tsx {{ mark: [[3, 8]] }}
<ClerkProvider
  appearance={{
    signIn: {
      variables: {
        colorPrimary: '#0000ff', // blue
        colorForeground: '#000000', // black
      },
    },
  }}
>
  {/* ... */}
</ClerkProvider>
```

### Apply `variables` to a single Clerk component

To customize a single Clerk component, pass the `variables` property to the `appearance` prop of the Clerk component.

The following example shows how to customize the [`<SignIn />`](https://clerk.com/docs/nextjs/reference/components/authentication/sign-in.md) component by setting the primary color to blue and the text color to black.

```tsx {{ mark: [[3, 6]] }}
<SignIn
  appearance={{
    variables: {
      colorPrimary: '#0000ff', // blue
      colorForeground: '#000000', // black
    },
  }}
/>
```

### Using CSS variables

> Please consider this approach with browser compatibility in mind, as it may not work in older browsers. See [`Browser Compatibility Considerations`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/variables.md#browser-compatibility-considerations) for details.

You can also use CSS variables to customize the appearance of Clerk components. This approach is particularly useful when:

- You have a pre-defined design system with CSS custom properties
- You want to support automatic dark/light mode switching
- You need to dynamically update colors based on user preferences
- You're integrating Clerk into an existing application with established CSS variables

The following example demonstrates how to use CSS variables to customize the appearance of Clerk components, but for maximum browser compatibility, it's recommended to use direct color values instead.

Use the following tabs to view the code necessary for each file.

**layout.tsx**

```tsx {{ mark: [4] }}
<ClerkProvider
  appearance={{
    variables: {
      colorPrimary: 'var(--brand-primary)',
    },
  }}
>
  {/* ... */}
</ClerkProvider>
```

**global.css**

```css
:root {
  --brand-primary: oklch(49.1% 0.27 292.581);
}

@media (prefers-color-scheme: dark) {
  :root {
    --brand-primary: oklch(54.1% 0.281 293.009);
  }
}
```

### Clerk CSS variables

Clerk exposes native CSS variables if you would prefer to define variables directly in your application's stylesheet. All variables exposed through the `appearance` object are also exposed as CSS variables; see the [`properties`](https://clerk.com/docs/nextjs/guides/customizing-clerk/appearance-prop/variables.md#properties) section for a list of the available variables.

The Clerk CSS variables are prefixed with `clerk-` and are in kebab-case:

```css
:root {
  --clerk-color-primary: #0000ff; /* colorPrimary */
  --clerk-color-foreground: #000000; /* colorForeground */
}
```
# captcha prop

The `captcha` property can be used to change the appearance of the CAPTCHA widget.

## Properties

| Name                                                        | Type                                                                                                                                                                                                                                | Description                                  |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| theme                                                       | 'auto' | 'light' | 'dark'                                                                                                                                                                                                         | The CAPTCHA widget theme. Defaults to auto.  |
| size                                                        | 'normal' | 'flexible' | 'compact'                                                                                                                                                                                                 | The CAPTCHA widget size. Defaults to normal. |
| appearance.captcha.language: Set by this language property. | localization.locale: Set by the localization prop on <ClerkProvider>. Some languages are supported by Clerk but not by Cloudflare Turnstile, which is used for the CAPTCHA widget. See Cloudflare Turnstile's supported languages. |                                              |

## Usage

To customize the CAPTCHA widget, pass the `appearance` prop to the [`<ClerkProvider>`](https://clerk.com/docs/nextjs/reference/components/clerk-provider.md) component. The `appearance` prop accepts the property `captcha`, which can be used to apply different changes to the widget.

In the following example, the CAPTCHA is customized to use the dark theme, a flexible size, and Spanish as the display language.

```tsx {{ mark: [[3, 7]] }}
<ClerkProvider
  appearance={{
    captcha: {
      theme: 'dark',
      size: 'flexible',
      language: 'es-ES',
    },
  }}
>
  {/* ... */}
</ClerkProvider>
```
# Bring your own CSS

Clerk supports multiple ways to bring your own CSS and styles to its prebuilt components. You can either style using the `appearance.elements` prop, or target Clerk's stable CSS classes directly in your stylesheet.

## Apply the simple theme

In some cases, customizing the default theme of Clerk's components may require complex overrides to achieve your desired styles. To simplify the process, Clerk offers a `simple` theme that removes advanced styling and provides a clean starting point for further customization. To use the `simple` theme, apply it using the `appearance.theme` prop.

```tsx {{ mark: ['simple'] }}
<ClerkProvider
  appearance={{
    theme: 'simple',
  }}
></ClerkProvider>
```

## Finding the elements to style

If you want full control over the appearance of a Clerk component, you can target the underlying elements by using their CSS classes and then apply your own styles.

First, you need to identify the underlying element of the Clerk component you want to style. You can do this by **inspecting** the HTML of the component.

For example, if you want to style the primary button in a Clerk component, you can right-click on the primary button and select "Inspect" from the menu. This will open the browser's developer tools and highlight the element in the HTML, as shown in the following image:

![The inspect element tab opened with an element selected. It shows a list of classes and a lock icon in between human-readable classnames and randomly generated ones](https://clerk.com/docs/images/customization/identifying_elements.png)

When you select an element that is part of a Clerk component, you'll notice a list of classes like so:

```html
cl-formButtonPrimary cl-button 🔒️ cl-internal-1ta0xpz
```

Any of the classes listed before the lock icon (🔒️) are safe to rely on, such as `cl-formButtonPrimary` or `cl-button` from the previous example. You'll use these classes to target elements of the Clerk component.

> Anything after the lock icon (🔒️) are internal classes used for Clerk's internal styling and should not be modified.

Once you have identified the classes of the element you want to target, you can apply your custom styles in your existing stylesheet, or via the `appearance.elements` prop.

## Use a stylesheet

You can style the elements of a Clerk component with CSS in your existing stylesheet.

For this example, say you want to style the primary button in a Clerk component. You inspect the primary button to find the classes that you can use to target the element:

```html
cl-formButtonPrimary cl-button 🔒️ cl-internal-1ta0xpz
```

You can then create a CSS file, use the classes you identified to target the primary button, and apply your custom styles. In this case, `cl-formButtonPrimary` is the class you want to use because it's specific to the primary button:

```css {{ filename: 'styles/global.css' }}
.cl-formButtonPrimary {
  font-size: 14px;
  text-transform: none;
  background-color: #611bbd;
}

.cl-formButtonPrimary:hover,
.cl-formButtonPrimary:focus,
.cl-formButtonPrimary:active {
  background-color: #49247a;
}
```

## Use custom CSS classes

You can pass additional classes to Clerk component elements by using the `elements` property on the `appearance` prop.

For example, an element in a Clerk component will have classes that look something like this:

```html
cl-formButtonPrimary cl-button 🔒️ cl-internal-1ta0xpz
```

Remove the `cl-` prefix from a class and use it as the key for a new object in the `elements` property. The value of this object should be the string of classes you want to apply to the element.

The following example shows how to style the primary button in a `<SignIn />` component with custom CSS classes:

```tsx {{ mark: [4] }}
<SignIn
  appearance={{
    elements: {
      formButtonPrimary: 'your-org-button org-red-button',
    },
  }}
/>
```

## Use Tailwind

To use Tailwind CSS v4, you must set the `cssLayerName` property to ensure that Tailwind's utility styles are applied after Clerk's styles.

It's recommended to add this to the [`<ClerkProvider>`](https://clerk.com/docs/nextjs/reference/components/clerk-provider.md) that wraps your app so that it's applied to all Clerk components, as shown in the following example. The example names the layer `clerk` but you can name it anything you want.

Use the following tabs to view the code necessary for each file.

**layout.tsx**

```tsx {{ mark: ["cssLayerName: 'clerk'"] }}
<ClerkProvider
  appearance={{
    cssLayerName: 'clerk',
  }}
>
  {/* ... */}
</ClerkProvider>
```

**global.css**

```css {{ mark: ['clerk'] }}
@layer theme, base, clerk, components, utilities;
@import 'tailwindcss';
```

Then, you can use Tailwind's classes to style the elements of the Clerk component. The following example shows how to use Tailwind classes to style the primary button in a `<SignIn />` component:

```tsx {{ mark: [4] }}
<SignIn
  appearance={{
    elements: {
      formButtonPrimary: 'bg-slate-500 hover:bg-slate-400 text-sm',
    },
  }}
/>
```

#### Use CSS modules to style Clerk components

CSS modules are a great way to scope your CSS to a specific component.

Create your module file and add the CSS you want to apply, as shown in the following example for the `<SignIn />` component:

```css {{ filename: 'styles/SignIn.module.css' }}
.primaryColor {
  background-color: bisque;
  color: black;
}
```

Then you can apply this by importing the file and using the classes whenever required:

```tsx {{ mark: [1, 8] }}
import styles from '../styles/SignIn.module.css'

export default function CustomSignIn() {
  return (
    <SignIn
      appearance={{
        elements: {
          formButtonPrimary: styles.primaryColor,
        },
      }}
    />
  )
}
```

## Use inline CSS objects

You can style the elements of a Clerk component with inline CSS objects.

The following example shows how to style the primary button in a `<SignIn />` component with an inline CSS object:

```tsx {{ mark: [[4, 11]] }}
<SignIn
  appearance={{
    elements: {
      formButtonPrimary: {
        fontSize: 14,
        textTransform: 'none',
        backgroundColor: '#611BBD',
        '&:hover, &:focus, &:active': {
          backgroundColor: '#49247A',
        },
      },
    },
  }}
/>
```
# Add custom pages and links to the <OrganizationProfile /> component

The [`<OrganizationProfile />`](https://clerk.com/docs/nextjs/reference/components/organization/organization-profile.md) component supports the addition of custom pages and external links to the component's sidenav. It only accepts the following components as children:

- `<OrganizationSwitcher.OrganizationProfilePage />` or `<OrganizationProfile.Page />` to add a [`custom page`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/organization-profile.md#add-a-custom-page).
- `<OrganizationSwitcher.OrganizationProfileLink />` or `<OrganizationProfile.Link />` to add a [`custom link`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/organization-profile.md#add-a-custom-link).

You can also [`reorder default routes`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/organization-profile.md#reorder-default-routes).

## Before you start

Before you start, it's important to understand how the `<OrganizationProfile />` can be accessed:

- As a modal: When a user selects the [`<OrganizationSwitcher />`](https://clerk.com/docs/nextjs/reference/components/organization/organization-switcher.md) component and then selects the **Manage Organization** option, the `<OrganizationProfile />` will open as a modal by default.
- As a dedicated page: You can embed the `<OrganizationProfile />` component itself in a dedicated page.

This guide includes examples for both use cases. On the code examples, you can select one of the following two tabs to see the implementation for your preferred use case:

- `<OrganizationSwitcher />` tab: By default, the `<OrganizationSwitcher />` sets `organizationProfileMode='modal'`. If you are using the default settings, then you should select this tab.
- `Dedicated page` tab: If you do not want the `<OrganizationProfile />` to open as a modal, then you should select this tab. For these examples, on the `<OrganizationSwitcher />` component, you need to set `organizationProfileMode='navigation'` and `organizationProfileUrl='/organization-profile'`.

## Add a custom page

To add a custom page to the `<OrganizationProfile />` component, you will need to use one of the following components, depending on the use case mentioned in the [`Before you start`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/organization-profile.md#before-you-start) section.

| Use case                                                    | Component to use                                   |
| ----------------------------------------------------------- | -------------------------------------------------- |
| `<OrganizationSwitcher />` component                        | `<OrganizationSwitcher.OrganizationProfilePage />` |
| Dedicated page with the `<OrganizationProfile />` component | `<OrganizationProfile.Page />`                     |

### Props

`<OrganizationSwitcher.OrganizationProfilePage />` and `<OrganizationProfile.Page />` accept the following props, all of which are **required**:

| Name      | Type               | Description                                                                                                                                                                                                                                    |
| --------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| label     | string             | The name that will be displayed in the navigation sidenav for the custom page.                                                                                                                                                                 |
| labelIcon | React.ReactElement | An icon displayed next to the label in the navigation sidenav.                                                                                                                                                                                 |
| url       | string             | The path segment that will be used to navigate to the custom page. For example, if the <OrganizationProfile /> component is rendered at /organization, then the custom page will be accessed at /organization/{url} when using path routing. |
| children  | React.ReactElement | The content to be rendered inside the custom page.                                                                                                                                                                                             |

### Example

The following example demonstrates two ways that you can render content in a custom page: **as a component** or **as a direct child**.

**<OrganizationSwitcher />**

```tsx {{ filename: 'components/Header.tsx', collapsible: true }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomPage = () => {
  return (
    <div>
      <h1>Custom page</h1>
      <p>This is the content of the custom page.</p>
    </div>
  )
}

const Header = () => (
  <header>
    <OrganizationSwitcher>
      {/* You can pass the content as a component */}
      <OrganizationSwitcher.OrganizationProfilePage
        label="Custom Page"
        url="custom"
        labelIcon={<DotIcon />}
      >
        <CustomPage />
      </OrganizationSwitcher.OrganizationProfilePage>

      {/* You can also pass the content as direct children */}
      <OrganizationSwitcher.OrganizationProfilePage
        label="Terms"
        labelIcon={<DotIcon />}
        url="terms"
      >
        <div>
          <h1>Custom Terms Page</h1>
          <p>This is the content of the custom terms page.</p>
        </div>
      </OrganizationSwitcher.OrganizationProfilePage>
    </OrganizationSwitcher>
  </header>
)

export default Header
```

**Dedicated page**

```tsx {{ filename: 'organization-profile/page.tsx', collapsible: true }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomPage = () => {
  return (
    <div>
      <h1>Custom page</h1>
      <p>This is the content of the custom page.</p>
    </div>
  )
}

const OrganizationProfilePage = () => (
  <OrganizationProfile path="/organization-profile" routing="path">
    {/* You can pass the content as a component */}
    <OrganizationProfile.Page label="Custom Page" labelIcon={<DotIcon />} url="custom-page">
      <CustomPage />
    </OrganizationProfile.Page>

    {/* You can also pass the content as direct children */}
    <OrganizationProfile.Page label="Terms" labelIcon={<DotIcon />} url="terms">
      <div>
        <h1>Custom Terms Page</h1>
        <p>This is the content of the custom terms page.</p>
      </div>
    </OrganizationProfile.Page>
  </OrganizationProfile>
)

export default OrganizationProfilePage
```

## Add a custom link

To add a custom link to the `<OrganizationProfile />` navigation sidenav, you will need to use one of the following components, depending on the use case mentioned in the [`Before you start`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/organization-profile.md#before-you-start) section.

| Use case                                                    | Component to use                                   |
| ----------------------------------------------------------- | -------------------------------------------------- |
| `<OrganizationSwitcher />` component                        | `<OrganizationSwitcher.OrganizationProfileLink />` |
| Dedicated page with the `<OrganizationProfile />` component | `<OrganizationProfile.Link />`                     |

### Props

`<OrganizationSwitcher.OrganizationProfileLink />` and `<OrganizationProfile.Link />` accept the following props, all of which are **required**:

| Name      | Type               | Description                                                                                                                                                                                                                                                  |
| --------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| label     | string             | The name that will be displayed in the navigation sidenav for the link.                                                                                                                                                                                      |
| labelIcon | React.ReactElement | An icon displayed next to the label in the navigation sidenav.                                                                                                                                                                                               |
| url       | string             | The full URL or path that will be used to navigate to the external link. For path segments, if the <OrganizationProfile /> component is rendered at /organization, then the external link will be accessed at /organization/{url} when using path routing. |

### Example

The following example adds a custom link to the `<OrganizationProfile />` sidenav that navigates to the homepage.

**<OrganizationSwitcher />**

```tsx {{ filename: 'components/Header.tsx' }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const Header = () => (
  <header>
    <OrganizationSwitcher>
      <OrganizationSwitcher.OrganizationProfileLink
        label="Homepage"
        url="/"
        labelIcon={<DotIcon />}
      />
    </OrganizationSwitcher>
  </header>
)

export default Header
```

**Dedicated page**

```tsx {{ filename: 'organization-profile/page.tsx' }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const OrganizationProfilePage = () => (
  <OrganizationProfile path="/organization-profile" routing="path">
    <OrganizationProfile.Link label="Homepage" labelIcon={<DotIcon />} url="/" />
  </OrganizationProfile>
)

export default OrganizationProfilePage
```

## Reorder default routes

The `<OrganizationProfile />` component includes two default menu items: `Members` and `General`, in that order. You can reorder these default items by setting the `label` prop to `'members'` or `'general'`. This will target the existing default item and allow you to rearrange it.

Note that when reordering default routes, the first item in the navigation sidenav cannot be a custom link.

### Example

The following example adds a custom page as the first item in the sidenav, followed by a custom link to the homepage, and then the default `Members` and `General` pages.

**<OrganizationSwitcher />**

```tsx {{ filename: 'components/Header.tsx', collapsible: true }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomPage = () => {
  return (
    <div>
      <h1>Custom page</h1>
      <p>This is the content of the custom page.</p>
    </div>
  )
}

const Header = () => (
  <header>
    <OrganizationSwitcher>
      <OrganizationSwitcher.OrganizationProfilePage
        label="Custom Page"
        url="custom"
        labelIcon={<DotIcon />}
      >
        <CustomPage />
      </OrganizationSwitcher.OrganizationProfilePage>
      <OrganizationSwitcher.OrganizationProfileLink
        label="Homepage"
        url="/"
        labelIcon={<DotIcon />}
      />
      <OrganizationSwitcher.OrganizationProfilePage label="members" />
      <OrganizationSwitcher.OrganizationProfilePage label="general" />
    </OrganizationSwitcher>
  </header>
)

export default Header
```

**Dedicated Page**

```tsx {{ filename: 'organization-profile/page.tsx', collapsible: true }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomPage = () => {
  return (
    <div>
      <h1>Custom page</h1>
      <p>This is the content of the custom page.</p>
    </div>
  )
}

const OrganizationProfilePage = () => (
  <OrganizationProfile>
    <OrganizationProfile.Page label="Custom Page" url="custom" labelIcon={<DotIcon />}>
      <CustomPage />
    </OrganizationProfile.Page>
    <OrganizationProfile.Link label="Homepage" url="/" labelIcon={<DotIcon />} />
    <OrganizationProfile.Page label="members" />
    <OrganizationProfile.Page label="general" />
  </OrganizationProfile>
)

export default OrganizationProfilePage
```
# Add custom pages and links to the <UserProfile /> component

The [`<UserProfile />`](https://clerk.com/docs/nextjs/reference/components/user/user-profile.md) component supports the addition of custom pages and external links to the component's sidenav. It only accepts the following components as children:

- `<UserButton.UserProfilePage />` or `<UserProfile.Page />` to add a [`custom page`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-profile.md#add-a-custom-page).
- `<UserButton.UserProfileLink />` or `<UserProfile.Link />` to add a [`custom link`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-profile.md#add-a-custom-link).

You can also [`reorder default routes`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-profile.md#reorder-default-routes).

## Before you start

Before you start, it's important to understand how the `<UserProfile />` can be accessed:

- As a modal: When a user selects the [`<UserButton />`](https://clerk.com/docs/nextjs/reference/components/user/user-button.md) component and then selects the **Manage account** menu item, the `<UserProfile />` will open as a modal by default.
- As a dedicated page: You can embed the `<UserProfile />` component itself in a dedicated page.

This guide includes examples for both use cases. On the code examples, you can select one of the following two tabs to see the implementation for your preferred use case:

- `<UserButton />` tab: By default, the `<UserButton />` sets `userProfileMode='modal'`. If you are using the default settings, then you should select this tab.
- `Dedicated page` tab: If you do not want the `<UserProfile />` to open as a modal, then you should select this tab. For these examples, on the `<UserButton />` component, you need to set `userProfileMode='navigation'` and `userProfileUrl='/user-profile'`.

## Add a custom page

To add a custom page to the `<UserProfile />` component, you will need to use one of the following components, depending on the use case mentioned in the [`Before you start`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-profile.md#before-you-start) section.

| Use case                                            | Component to use                 |
| --------------------------------------------------- | -------------------------------- |
| `<UserButton />` component                          | `<UserButton.UserProfilePage />` |
| Dedicated page with the `<UserProfile />` component | `<UserProfile.Page />`           |

### Props

`<UserButton.UserProfilePage />` and `<UserProfile.Page />` accept the following props, all of which are **required**:

| Name      | Type               | Description                                                                                                                                                                                                            |
| --------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| label     | string             | The name that will be displayed in the navigation sidenav for the custom page.                                                                                                                                         |
| labelIcon | React.ReactElement | An icon displayed next to the label in the navigation sidenav.                                                                                                                                                         |
| url       | string             | The path segment that will be used to navigate to the custom page. For example, if the <UserProfile /> component is rendered at /user, then the custom page will be accessed at /user/{url} when using path routing. |
| children  | React.ReactElement | The content to be rendered inside the custom page.                                                                                                                                                                     |

### Example

The following example demonstrates two ways that you can render content in a custom page: **as a component** or **as a direct child**.

**<UserButton />**

```tsx {{ filename: 'components/Header.tsx', collapsible: true }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomPage = () => {
  return (
    <div>
      <h1>Custom page</h1>
      <p>This is the content of the custom page.</p>
    </div>
  )
}

const Header = () => (
  <header>
    <UserButton>
      {/* You can pass the content as a component */}
      <UserButton.UserProfilePage label="Custom Page" url="custom" labelIcon={<DotIcon />}>
        <CustomPage />
      </UserButton.UserProfilePage>

      {/* You can also pass the content as direct children */}
      <UserButton.UserProfilePage label="Terms" labelIcon={<DotIcon />} url="terms">
        <div>
          <h1>Custom Terms Page</h1>
          <p>This is the content of the custom terms page.</p>
        </div>
      </UserButton.UserProfilePage>
    </UserButton>
  </header>
)

export default Header
```

**Dedicated page**

```tsx {{ filename: 'user-profile/page.tsx', collapsible: true }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomPage = () => {
  return (
    <div>
      <h1>Custom page</h1>
      <p>This is the content of the custom page.</p>
    </div>
  )
}

const UserProfilePage = () => (
  <UserProfile path="/user-profile" routing="path">
    {/* You can pass the content as a component */}
    <UserProfile.Page label="Custom Page" labelIcon={<DotIcon />} url="custom-page">
      <CustomPage />
    </UserProfile.Page>

    {/* You can also pass the content as direct children */}
    <UserProfile.Page label="Terms" labelIcon={<DotIcon />} url="terms">
      <div>
        <h1>Custom Terms Page</h1>
        <p>This is the content of the custom terms page.</p>
      </div>
    </UserProfile.Page>
  </UserProfile>
)

export default UserProfilePage
```

## Add a custom link

To add a custom link to the `<UserProfile />` component, you will need to use one of the following components, depending on the use case mentioned in the [`Before you start`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-profile.md#before-you-start) section.

| Use case                                            | Component to use                 |
| --------------------------------------------------- | -------------------------------- |
| `<UserButton />` component                          | `<UserButton.UserProfileLink />` |
| Dedicated page with the `<UserProfile />` component | `<UserProfile.Link />`           |

### Props

`<UserButton.UserProfileLink />` and `<UserProfile.Link />` accept the following props, all of which are **required**:

| Name      | Type               | Description                                                                                                                                                                                                            |
| --------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| label     | string             | The name that will be displayed in the navigation sidenav for the link.                                                                                                                                                |
| labelIcon | React.ReactElement | An icon displayed next to the label in the navigation sidenav.                                                                                                                                                         |
| url       | string             | The path segment that will be used to navigate to the custom page. For example, if the <UserProfile /> component is rendered at /user, then the custom link will be navigate to /user/{url} when using path routing. |

### Example

The following example adds a custom link to the `<UserProfile />` sidenav that navigates to the homepage.

**<UserButton />**

```tsx {{ filename: 'components/Header.tsx', collapsible: true }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const Header = () => (
  <header>
    <UserButton>
      <UserButton.UserProfileLink label="Homepage" url="/" labelIcon={<DotIcon />} />
    </UserButton>
  </header>
)

export default Header
```

**Dedicated page**

```tsx {{ filename: 'user-profile/page.tsx' }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const UserProfilePage = () => (
  <UserProfile path="/user-profile" routing="path">
    <UserProfile.Link label="Homepage" labelIcon={<DotIcon />} url="/" />
  </UserProfile>
)

export default UserProfilePage
```

## Reorder default routes

The `<UserProfile />` component includes two default menu items: `Account` and `Security`, in that order. You can reorder these default items by setting the `label` prop to `'account'` or `'security'`. This will target the existing default item and allow you to rearrange it.

Note that when reordering default routes, the first item in the navigation sidenav cannot be a custom link.

### Example

The following example adds a custom page as the first item in the sidenav, followed by a custom link to the homepage, and then the default `Account` and `Security` pages.

**<UserButton />**

```tsx {{ filename: 'components/Header.tsx', collapsible: true }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomPage = () => {
  return (
    <div>
      <h1>Custom page</h1>
      <p>This is the content of the custom page.</p>
    </div>
  )
}

const Header = () => (
  <header>
    <UserButton>
      <UserButton.UserProfilePage label="Custom Page" url="custom" labelIcon={<DotIcon />}>
        <CustomPage />
      </UserButton.UserProfilePage>
      <UserButton.UserProfileLink label="Homepage" url="/" labelIcon={<DotIcon />} />
      <UserButton.UserProfilePage label="account" />
      <UserButton.UserProfilePage label="security" />
    </UserButton>
  </header>
)

export default Header
```

**Dedicated page**

```tsx {{ filename: 'user-profile/page.tsx', collapsible: true }}
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomPage = () => {
  return (
    <div>
      <h1>Custom page</h1>
      <p>This is the content of the custom page.</p>
    </div>
  )
}

const UserProfilePage = () => (
  <UserProfile>
    <UserProfile.Page label="Custom Page" url="custom" labelIcon={<DotIcon />}>
      <CustomPage />
    </UserProfile.Page>
    <UserProfile.Link label="Homepage" url="/" labelIcon={<DotIcon />} />
    <UserProfile.Page label="account" />
    <UserProfile.Page label="security" />
  </UserProfile>
)

export default UserProfilePage
```
# Add custom items and links to the <UserButton /> component

The [`<UserButton />`](https://clerk.com/docs/nextjs/reference/components/user/user-button.md) component supports _custom_ menu items, allowing the incorporation of app-specific settings or additional functionality.

There are two types of custom menu items available:

- [`<UserButton.Action>`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-button.md#user-button-action) - A menu item that triggers an action when clicked.
- [`<UserButton.Link>`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-button.md#user-button-link) - A menu item that navigates to a page when clicked.

You can also [`reorder default items`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-button.md#reorder-default-items) and [`conditionally render menu items`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-button.md#conditionally-render-menu-items).

## `<UserButton.Action>`

`<UserButton.Action />` allows you to add actions to the `<UserButton />` component, like opening a chat or triggering a modal.

### Props

`<UserButton.Action />` accepts the following props:

| Name      | Type               | Description                                                                           |
| --------- | ------------------ | ------------------------------------------------------------------------------------- |
| label     | string             | The name that will be displayed in the menu of the user button.                       |
| labelIcon | React.ReactElement | An icon displayed next to the label in the menu.                                      |
| open?     | string             | The path segment that will be used to open the user profile modal to a specific page. |
| onClick?  | void               | A function to be called when the menu item is clicked.                                |

### Examples

#### Add an action

The following example adds an "Open chat" action to the `<UserButton />` component. When a user selects the `<UserButton />`, there will be an "Open chat" menu item.

```tsx
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomUserButton = () => {
  return (
    <header>
      <UserButton>
        <UserButton.MenuItems>
          <UserButton.Action
            label="Open chat"
            labelIcon={<DotIcon />}
            onClick={() => alert('init chat')}
          />
        </UserButton.MenuItems>
      </UserButton>
    </header>
  )
}

export default CustomUserButton
```

#### Add an action and a custom page

The following example adds an "Open help" action to the `<UserButton />` component, as well as a [`custom page`](https://clerk.com/docs/nextjs/guides/customizing-clerk/adding-items/user-profile.md) titled "Help". When a user selects the `<UserButton />`, there will be "Open help" and "Help" menu items.

```tsx
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomUserButton = () => {
  return (
    <header>
      <UserButton>
        <UserButton.MenuItems>
          <UserButton.Action label="Open help" labelIcon={<DotIcon />} open="help" />
        </UserButton.MenuItems>

        <UserButton.UserProfilePage label="Help" labelIcon={<DotIcon />} url="help">
          <div>
            <h1>Help Page</h1>
            <p>This is the custom help page</p>
          </div>
        </UserButton.UserProfilePage>
      </UserButton>
    </header>
  )
}

export default CustomUserButton
```

## `<UserButton.Link>`

`<UserButton.Link />` allows you to add links to the `<UserButton />` component, like custom pages or external URLs.

### Props

`<UserButton.Link />` accept the following props, all of which are **required**:

| Name      | Type               | Description                                                        |
| --------- | ------------------ | ------------------------------------------------------------------ |
| label     | string             | The name that will be displayed in the menu of the user button.    |
| labelIcon | React.ReactElement | An icon displayed next to the label in the menu.                   |
| href      | string             | The path segment that will be used to navigate to the custom page. |

### Example

The following example adds a "Create organization" link to the `<UserButton />` component. When a user selects the `<UserButton />`, there will be a "Create organization" menu item.

```tsx
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomUserButton = () => {
  return (
    <header>
      <UserButton>
        <UserButton.MenuItems>
          <UserButton.Link
            label="Create organization"
            labelIcon={<DotIcon />}
            href="/create-organization"
          />
        </UserButton.MenuItems>
      </UserButton>
    </header>
  )
}

export default CustomUserButton
```

## Reorder default items

The `<UserButton />` component includes two default menu items: `Manage account` and `Sign out`, in that order. You can reorder these default items by setting the `label` prop to `'manageAccount'` or `'signOut'`. This will target the existing default item and allow you to rearrange it.

In the following example, the "Sign out" menu item is moved to the top of the menu, a custom "Create organization" link is added as the second menu item, and the "Manage account" menu item is moved to the bottom of the menu.

```tsx
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomUserButton = () => {
  return (
    <header>
      <UserButton>
        <UserButton.MenuItems>
          <UserButton.Action label="signOut" />
          <UserButton.Link
            label="Create organization"
            labelIcon={<DotIcon />}
            href="/create-organization"
          />
          <UserButton.Action label="manageAccount" />
        </UserButton.MenuItems>
      </UserButton>
    </header>
  )
}

export default CustomUserButton
```

## Conditionally render menu items

To conditionally render menu items based on a user's Role or Custom Permissions, you can use the [`has()`](https://clerk.com/docs/reference/backend/types/auth-object.md#has) helper function.

In the following example, the "Create organization" menu item will only render if the current user has the `org:app:admin` permission.

```tsx
const DotIcon = () => {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="currentColor">
      <path d="M256 512A256 256 0 1 0 256 0a256 256 0 1 0 0 512z" />
    </svg>
  )
}

const CustomUserButton = () => {
  const { has, isLoaded } = useAuth()

  if (!isLoaded) {
    return <span>Loading...</span>
  }

  const isAdmin = has({ permission: 'org:app:admin' })

  return (
    <header>
      <UserButton>
        {isAdmin && (
          <UserButton.MenuItems>
            <UserButton.Link
              label="Create organization"
              labelIcon={<DotIcon />}
              href="/create-organization"
            />
          </UserButton.MenuItems>
        )}
      </UserButton>
    </header>
  )
}

export default CustomUserButton
```
# Email and SMS templates

Clerk provides a templating system that allows you to customize the default system email and SMS messages sent during authentication flows.

The template editor enables you to change the wording and styling so that it is more consistent with your own branding.

It is also a useful way to translate the content to another target language in the case that English is not the default locale of your application.

## Before you start

### Revolvapp WYSIWYG email editor plugin

The email editor uses the [Revolvapp](https://imperavi.com/legacy/revolvapp/) WYSIWYG email template editor plugin by Imperavi. To acquaint yourself with the template markup syntax, consult [Imperavi's docs](https://imperavi.com/legacy/revolvapp/docs/syntax/quick-start).

As you will see, the template markup is an HTML-like language and each type of node supports its own set of attributes which control its behavior. A lot of the attributes are borrowed from HTML itself.

Revolvapp allows the user to design the template using blocks and under the hood transpiles its markup to table-based HTML so that the resulting email renders consistently across email clients.

### Handlebars templating language

Both the email and SMS editor use the [Handlebars](https://handlebarsjs.com/) templating language for the interpolation of dynamic values into your content via variables. Variables are wrapped in double curly braces. For example: `{{app.name}}`. When the message is to be sent, the variable will be replaced with the actual value, which in this example would be the name of the application.

When editing a template in the Clerk Dashboard, you can insert variables at the desired position, so there is no need to write them by hand. Though, you can still do so if you like.

> In order to unescape special characters, you may need to wrap variables in triple curly braces. For example: `{{{app.name}}}`. This will allow special characters (e.g. `'`, `&`) to appear as displayed and not as escaped HTML entities (e.g. `&apos;`, `&amp;`).

| Variable name                | Description                                                                                                        |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `action_url`                 | The URL the user will be redirected to after visiting the link.                                                    |
| `app.domain_name`            | The domain name of the application.                                                                                |
| `app.logo_image_url`         | The URL of the logo image of the application.                                                                      |
| `app.name`                   | The name of the application.                                                                                       |
| `invitation.expires_in_days` | The number of days until the invitation expires.                                                                   |
| `invitation.public_metadata` | The [public metadata](https://clerk.com/docs/guides/users/inviting.md#with-invitation-metadata) of the invitation. |
| `inviter.name`               | The name of the user who invited the recipient.                                                                    |

## Edit email templates

To access the email templates:

1. In the Clerk Dashboard, navigate to the [**Emails**](https://dashboard.clerk.com/~/customization/email) page.
2. Select a template to edit.
3. Once you have selected a template, you will be presented with [template operations](#template-operations), the [template settings](#email-template-settings), and [the WYSIWYG editor](#email-wysiwyg-editor).

### Template operations

The following operations are available for an email template:

- **Preview**: enables you to get an idea of how the template will render when sent to the recipient. This is useful for sampling your changes without actually having to commit them first. The `app_logo` and `copyright` sections (if present) will be replaced with their actual markup in this view.
- **Copy**: copies the current state of the editor to another instance. This is especially useful for promoting changes from your development or staging environment to production after you have tested them. **The copy icon will not appear if there are no other instances available on your application.**
- **Revert**: reverts to the system default template version. This can be useful if you want to start over from scratch.
- **Reset**: undo all changes since the last save by selecting the **Reset** button at the bottom right of the dashboard.

### Email template settings

The following settings can be changed per email template:

- **Delivered by Clerk**: Clerk will deliver your emails using its own Email Service Provider (ESP), which is currently [SendGrid](https://sendgrid.com/). However, if you wish to handle delivery of emails on your own, then you can toggle this setting off. This means that Clerk will no longer be sending this particular email and in order to deliver it yourself, you will need to listen to the `emails.created` [webhook](https://clerk.com/docs/guides/development/webhooks/overview.md) and extract the necessary info from the event payload.
- **Name**: a name for the template on the template listing page. It does not affect the outgoing email in any way.
- **From**: the email address that will be used as the **From** address in the email header. The format is `<local part>@<your-domain>`. You can change the local part to a custom value. If no value is provided, it defaults `noreply`.
- **Reply-To**: the email address that will be used as the **Reply-To** address in the email header. This is useful if you want to direct replies to a different email address than the one used in the **From** field. The format is `<local part>@<your-domain>`. You can change the local part to a custom value. If no value is provided, the **Reply-To** header will be omitted.
- **Subject**: the subject line of the email.

### Email WYSIWYG editor

The email WYSIWYG editor is split into two parts:

- [The toolbar](#toolbar-controls)
- [The text area](#text-area-controls)

#### Toolbar controls

The toolbar is located at the top of the editor and contains the following controls, in order from left to right:

- **Shortcut** button
- **Mobile view** toggle
- **HTML mode** toggle - For this tool to appear, you will need to unselect any currently selected block.
- **Background** button
- **Settings** button

For the following controls to appear, you will need to select an existing block in the text area. These controls will not be visible otherwise.

- **Add block** button
- **Alignment** button
- **Link** button
- **Text color** button
- **Variable** button
- **Border** button

#### Text area controls

The email WYSIWYG editor text area is intended mainly for authoring content. Though, if you select a block, a set of tools will also appear. In order from top to bottom, these are:

- **Move handle**
- **Delete**
- **Clone**

## Edit SMS templates

To access the SMS templates:

1. In the Clerk Dashboard, navigate to the [**SMS**](https://dashboard.clerk.com/~/customization/sms) page.
2. Select a template to edit. You can also disable certain SMS notifications.
3. You'll be redirected to the template's page where you can see what the template looks like. To customize the content of an SMS message, you must deliver it yourself; see the [**Delivered by Clerk**](#delivered-by-clerk) section for more information.

### Delivered by Clerk

Clerk will deliver your SMS messages using its own SMS Gateway. However, if you wish to handle SMS delivery on your own, then you can toggle **Delivered by Clerk** off.

This means that Clerk will no longer be sending this particular SMS and in order to deliver it yourself, you will need to listen to the `sms.created` [webhook](https://clerk.com/docs/guides/development/webhooks/overview.md) and extract the necessary info from the event payload.

> Remember, this is a per-template setting and will not be applied to other templates.
# Localization prop (experimental)

> This feature is currently experimental and may not behave as expected. If you encounter any issues, [contact support](https://clerk.com/contact/support){{ target: '_blank' }} with as much detail as possible.

Clerk offers the ability to override the strings for all of the elements in each of the Clerk components. This allows you to provide localization for your users or change the wording to suit your brand.

## `@clerk/localizations`

The `@clerk/localizations` package contains predefined localizations for the Clerk components.

### Languages

Clerk currently supports the following languages with English as the default:

| English name          | Language tag (BCP 47) | Key    |
| --------------------- | --------------------- | ------ |
| Arabic (Saudi)        | ar-SA                 | `arSA` |
| Belarus               | be-BY                 | `beBY` |
| Bengali               | bn-IN                 | `bnIN` |
| Bulgarian             | bg-BG                 | `bgBG` |
| Catalan               | ca-ES                 | `caES` |
| Chinese (Simplified)  | zh-CN                 | `zhCN` |
| Chinese (Traditional) | zh-TW                 | `zhTW` |
| Croatian              | hr-HR                 | `hrHR` |
| Czech                 | cs-CZ                 | `csCZ` |
| Danish                | da-DK                 | `daDK` |
| Dutch                 | nl-BE                 | `nlBE` |
| Dutch                 | nl-NL                 | `nlNL` |
| English (GB)          | en-GB                 | `enGB` |
| English (US)          | en-US                 | `enUS` |
| Farsi                 | fa-IR                 | `faIR` |
| Finnish               | fi-FI                 | `fiFI` |
| French                | fr-FR                 | `frFR` |
| German                | de-DE                 | `deDE` |
| Greek                 | el-GR                 | `elGR` |
| Hebrew                | he-IL                 | `heIL` |
| Hindi                 | hi-IN                 | `hiIN` |
| Hungarian             | hu-HU                 | `huHU` |
| Icelandic             | is-IS                 | `isIS` |
| Italian               | it-IT                 | `itIT` |
| Indonesian            | id-ID                 | `idID` |
| Japanese              | ja-JP                 | `jaJP` |
| Kazakh                | kk-KZ                 | `kkKZ` |
| Korean                | ko-KR                 | `koKR` |
| Malay                 | ms-MY                 | `msMY` |
| Mongolian             | mn-MN                 | `mnMN` |
| Norwegian             | nb-NO                 | `nbNO` |
| Polish                | pl-PL                 | `plPL` |
| Portuguese (BR)       | pt-BR                 | `ptBR` |
| Portuguese (PT)       | pt-PT                 | `ptPT` |
| Romanian              | ro-RO                 | `roRO` |
| Russian               | ru-RU                 | `ruRU` |
| Serbian               | sr-RS                 | `srRS` |
| Slovak                | sk-SK                 | `skSK` |
| Spanish               | es-ES                 | `esES` |
| Spanish (Costa Rica)  | es-CR                 | `esCR` |
| Spanish (Mexico)      | es-MX                 | `esMX` |
| Spanish (Uruguay)     | es-UY                 | `esUY` |
| Swedish               | sv-SE                 | `svSE` |
| Tamil                 | ta-IN                 | `taIN` |
| Telugu                | te-IN                 | `teIN` |
| Thai                  | th-TH                 | `thTH` |
| Turkish               | tr-TR                 | `trTR` |
| Ukrainian             | uk-UA                 | `ukUA` |
| Vietnamese            | vi-VN                 | `viVN` |

### Usage

> The localizations will only update the text in the [`Clerk components`](https://clerk.com/docs/nextjs/reference/components/overview.md) used in your application. The hosted [Clerk Account Portal](https://clerk.com/docs/guides/account-portal/overview.md) will remain in English.

To get started, install the `@clerk/localizations` package.

```npm
npm install @clerk/localizations
```

Once the `@clerk/localizations` package is installed, you can import the localizations you need by removing the "-" from the locale. You can then pass the localization to the `localization` prop.

To apply a localization, pass the `appearance` prop to the [`<ClerkProvider>`](https://clerk.com/docs/nextjs/reference/components/clerk-provider.md) component. The `appearance` prop accepts the property `localization`, which can be set to the imported localization.

In the following example, the fr-FR locale is imported as `frFR` and applied to all Clerk components.

```tsx {{ prettier: false, mark: [1, 2, 4] }}
// fr-FR locale is imported as frFR
import { frFR } from '@clerk/localizations'

<ClerkProvider localization={frFR}>
  {/* ... */}
</ClerkProvider>
```

## Adding or updating a localization

Clerk's localizations are customer-sourced and we encourage customers to add or update localizations. To do so, follow these steps:

1. Fork the [https://github.com/clerk/javascript/](https://github.com/clerk/javascript/) repo.
2. Clone it locally to edit it.
3. Review Clerk's [Contributing](https://github.com/clerk/javascript/blob/main/docs/CONTRIBUTING.md) guide.
4. If you are updating an existing localization locate the file in `packages/localizations/src`
5. If you are adding a new language, copy the `en-US.ts` file and name it according to your language. The naming is the abbreviated language-region. For example, for French in Canada, it would be `fr-CA.ts.`
6. Go through the file and edit the entries.
7. If you are adding a new localization, add the language to the `packages/localizations/src/index.ts` file.
8. Commit your changes to git and push them to your fork. Create a [Pull Request](https://github.com/clerk/clerk-docs/pulls) from your fork to Clerk's repo against the `main` branch. We will review and either approve or ask for updates.

## Custom localizations

You can also provide your own localizations for the Clerk components. This is useful if you want to provide limited or quick localization for a language Clerk doesn't currently support, adjust the wording to match your brand, or customize default error messages.

First, you need to find the key for the element that you want to customize. To find the key for your translation, open up Clerk's [English localization file](https://github.com/clerk/javascript/blob/main/packages/localizations/src/en-US.ts). Search the file for the term that you want to customize.

For example, say you want to change the text of the "Continue" button on the `<SignIn />` component to say "LETS GO!". In this case, you'd search for "Continue". The first result that comes up is `formButtonPrimary`, which is the key for the "Continue" button.

Now that you know the key, you can pass it to the `localization` prop and set the value to the text you want to display. In this case, you'd set the value to "LETS GO!", as shown in the following example.

```tsx {{ prettier: false, mark: [[1, 4], 6] }}
// Set your customizations in a `localization` object
const localization = {
  formButtonPrimary: 'LETS GO!',
}

<ClerkProvider localization={localization}>
  {/* ... */}
</ClerkProvider>
```

You can also customize multiple entries by passing multiple keys. The following example updates the "to continue to" subtitles on the `<SignUp />` component to say "to access" instead.

```tsx {{ prettier: false, mark: [[1, 10], 12] }}
const localization = {
  signUp: {
    start: {
      subtitle: 'to access {{applicationName}}',
    },
    emailCode: {
      subtitle: 'to access {{applicationName}}',
    },
  },
}

<ClerkProvider localization={localization}>
  {/* ... */}
</ClerkProvider>
```

### Customize error messages

You can customize Clerk's default error messages by targeting the `unstable__errors` key. This key lets you define specific error keys for different error types and assign them custom message strings. You can find the full list of error keys in the [English localization file](https://github.com/clerk/javascript/blob/main/packages/localizations/src/en-US.ts). Search for the `unstable__errors` object to find the keys you can customize.

The following example updates the `not_allowed_access` error message. This message appears when a user tries to sign in with an email domain that isn't allowed to access your application.

```tsx {{ prettier: false, mark: [[1, 6], 8] }}
const localization = {
  unstable__errors: {
  not_allowed_access:
    'Send us an email if you want your corporate email domain allowlisted for access',
  },
}

<ClerkProvider localization={localization}>
  {/* ... */}
</ClerkProvider>
```
