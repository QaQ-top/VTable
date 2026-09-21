class EmEvent {
  static run(target, fn?: Function) {
    fn?.();
    fn && target.stage?.renderNextFrame();
  }
}

export {};