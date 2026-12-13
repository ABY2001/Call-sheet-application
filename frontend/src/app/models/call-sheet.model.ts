export class Scene {
  id = '';
  scene_number = '';
  description = '';
  time = '';

  constructor(data?: Partial<Scene>) {
    Object.assign(this, data);
  }
}

export class CastMember {
  id = '';
  name = '';
  character = '';
  call_time = '';

  constructor(data?: Partial<CastMember>) {
    Object.assign(this, data);
  }
}

export class TimelineEntry {
  time = '';
  kind: 'general' | 'cast' | 'scene' = 'scene';
  title = '';
  subtitle = '';
  item_id?: string;

  constructor(data?: Partial<TimelineEntry>) {
    Object.assign(this, data);
  }
}

export class CallSheetData {
  id = '';
  title = '';
  shoot_date = '';
  location = '';
  general_call_time = '';
  scenes: Scene[] = [];
  cast: CastMember[] = [];

  constructor(data?: Partial<CallSheetData>) {
    Object.assign(this, data);
  }
}

export class ParseResult {
  scenes: Scene[] = [];
  cast: CastMember[] = [];
  unparsedLines: string[] = [];

  constructor(data?: Partial<ParseResult>) {
    Object.assign(this, data);
  }
}
