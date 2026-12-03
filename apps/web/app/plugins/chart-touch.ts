import type { Directive } from 'vue'

/** `v-chart-touch` on a chart wrapper: readout by finger, no text selection (016 US4). */
const cleanups = new WeakMap<HTMLElement, () => void>()

const chartTouch: Directive<HTMLElement> = {
  mounted(element) {
    cleanups.set(element, attachChartTouch(element))
  },
  beforeUnmount(element) {
    cleanups.get(element)?.()
    cleanups.delete(element)
  },
  // Server render: only the class, the listeners come with hydration.
  getSSRProps: () => ({ class: CHART_TOUCH_CLASS }),
}

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.directive('chart-touch', chartTouch)
})
