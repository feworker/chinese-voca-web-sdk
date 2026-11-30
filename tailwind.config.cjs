module.exports = {
  content: ["./ui/**/*.tsx"],
  theme: {
    extend: {
      colors: Object.fromEntries(
        [
          "background",
          "foreground",
          "card",
          "muted",
          "muted-foreground",
          "primary",
          "primary-foreground",
          "border",
          "ring",
          "destructive",
          "accent",
        ].map((k) => [k, `hsl(var(--${k}))`]),
      ),
      borderRadius: { md: "var(--radius)", sm: "calc(var(--radius) - 2px)" },
    },
  },
  plugins: [],
};
