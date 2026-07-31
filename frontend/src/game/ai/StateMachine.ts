export interface StateContext {
  enemy: any;
  player: any;
  tileMap: any;
  enemies: any[];
}

export interface State {
  name: string;
  enter(context: StateContext): void;
  update(dt: number, context: StateContext): string | null;
  exit(context: StateContext): void;
}

export class StateMachine {
  private states = new Map<string, State>();
  private currentState: State | null = null;
  public currentStateName = 'patrol';

  public addState(state: State): void {
    this.states.set(state.name, state);
  }

  public setState(name: string, context: StateContext): void {
    if (this.currentState) {
      this.currentState.exit(context);
    }
    this.currentState = this.states.get(name) || null;
    this.currentStateName = name;
    if (this.currentState) {
      this.currentState.enter(context);
    }
  }

  public update(dt: number, context: StateContext): void {
    if (!this.currentState) {
      // Default to patrol
      if (this.states.has('patrol')) {
        this.setState('patrol', context);
      }
      return;
    }

    const nextState = this.currentState.update(dt, context);
    if (nextState && nextState !== this.currentStateName) {
      this.setState(nextState, context);
    }
  }
}
