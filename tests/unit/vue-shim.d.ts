// `typecheck:tests` runs plain tsc, which can't read SFCs; `nuxi typecheck` checks the components themselves
declare module '*.vue' {
  import type { DefineComponent } from 'vue'

  const component: DefineComponent
  export default component
}
