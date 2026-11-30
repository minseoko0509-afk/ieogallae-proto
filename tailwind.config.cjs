module.exports = Object.assign({
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        'primary': '#7B5CD6',
        'on-primary': '#FFFFFF',
        'deep-purple': '#3B2A6B',
        'on-deep-purple': '#FFFFFF',
        'surface': '#F4EEFF',
        'on-surface': '#3B2A6B',
        'surface-subtle': '#FFFFFF',
        'on-surface-subtle': '#3B2A6B',
        'border': '#3B2A6B',
        'muted': '#6B5B95',
        'pink': '#FF5FA2',
        'yellow': '#FFE27A',
        'on-yellow': '#3B2A6B',
      },
      borderRadius: {
        'sm': '0px',
        'DEFAULT': '0px',
        'md': '0px',
        'lg': '0px',
        'full': '9999px',
      },
      spacing: {
        'gutter-xs': '4px',
        'gutter-sm': '8px',
        'gutter-md': '12px',
        'gutter-lg': '16px',
        'gutter-xl': '20px',
        'section': '24px',
        'page-margin': '20px',
      },
      fontFamily: {
        'title': ['"Noto Sans KR"', 'sans-serif'],
        'body': ['"Noto Sans KR"', 'sans-serif'],
        'caption': ['"Noto Sans KR"', 'sans-serif'],
      },
      fontSize: {
        'title-lg': ['22px', { lineHeight: '30px', letterSpacing: '-0.3px', fontWeight: '700' }],
        'body-md': ['15px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '500' }],
        'body-bold': ['15px', { lineHeight: '22px', letterSpacing: '-0.1px', fontWeight: '700' }],
        'caption-sm': ['12px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '400' }],
      },
      transitionDuration: {
        'state-change': '100ms',
        'surface-enter': '200ms',
      },
      transitionDelay: {
        'state-change': '0ms',
        'surface-enter': '0ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'ease-out',
      },
    },
  },
}, {content:['./dist/**/*.html','./public/**/*.js'], plugins:[require('@tailwindcss/forms'),require('@tailwindcss/container-queries')]});
