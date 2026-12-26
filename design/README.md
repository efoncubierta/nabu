# The design system of Nabu

Guidelines for whoever makes a kit or a style, a person or an agent. They are about what Nabu draws. Whatever is built with Nabu has a design system of its own.

- `pages/` are its texts, and `components/` what is said about each picture.
- `build.ts` draws the pictures, from the style Clean and the three kits in `kits/`. It copies no value: if a part or a colour changes, so does this.
- `design.css` is only for the frames around the pictures.

```bash
npm run design
```

It writes `dist/design/project`, in the form that a Design System artifact of Claude takes. Everything there can be made again.
