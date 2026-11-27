// Aliased in nuxt.config.ts to the chart's own file inside vue-chrts, whose
// entry would pull every chart and map into the bundle.
declare module '#vue-chrts/AreaChart' {
  export { AreaChart as default } from 'vue-chrts'
}
declare module '#vue-chrts/LineChart' {
  export { LineChart as default } from 'vue-chrts'
}
