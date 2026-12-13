import { TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { CallSheetService } from './services/call-sheet.service';

describe('AppComponent & CallSheetService', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AppComponent],
    }).compileComponents();
  });

  it('starts with an empty sheet and cleared input fields', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.headerTitle).toBe('');
    expect(component.headerDate).toBe('');
    expect(component.headerLocation).toBe('');
    expect(component.headerGeneralCall).toBe('');
    expect(component.sceneTime).toBe('');
    expect(component.castCallTime).toBe('');

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.sheet-title')?.textContent).toContain(
      'Untitled Shoot'
    );
    expect(compiled.querySelectorAll('.timeline-item').length).toBe(0);
  });

  it('loads saved sheet from localStorage while keeping input fields cleared on refresh', () => {
    const service = TestBed.inject(CallSheetService);
    service.saveToStorage({
      id: 'test1',
      title: 'Night Shoot',
      shoot_date: '2026-12-20',
      location: 'Studio A',
      general_call_time: '07:00',
      cast: [{ id: 'c1', name: 'Maya Lin', character: 'Det. Sato', call_time: '07:30' }],
      scenes: [{ id: 's1', scene_number: '1A', description: 'Arrival', time: '08:15' }],
    });

    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.headerTitle).toBe('');
    expect(component.headerLocation).toBe('');

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.sheet-title')?.textContent).toContain('Night Shoot');
    expect(compiled.querySelectorAll('.timeline-item').length).toBe(3);
  });

  it('parses plain-text scenes and cast, and round-trips URL encoding', () => {
    const service = TestBed.inject(CallSheetService);
    const parsed = service.parsePlainText(
      [
        '07:30 Maya Lin (Det. Sato)',
        'Cast: Jordan Vance as Marcus - 08:00',
        '08:30 - Scene 1A: Diner exterior',
        'Sc 2 | 10:15am | Alleyway confrontation',
        'Line without a time',
      ].join('\n')
    );

    expect(parsed.cast.length).toBe(2);
    expect(parsed.scenes.length).toBe(2);
    expect(parsed.scenes[1].time).toBe('10:15');
    expect(parsed.unparsedLines).toEqual(['Line without a time']);

    const sheet = {
      id: 'enc1',
      title: 'Encoded Shoot',
      shoot_date: '2026-12-21',
      location: 'Downtown',
      general_call_time: '06:30',
      cast: parsed.cast,
      scenes: parsed.scenes,
    };
    const encoded = service.encodeSheetToParam(sheet);
    const decoded = service.decodeSheetFromParam(encoded);
    expect(decoded?.title).toBe('Encoded Shoot');
    expect(decoded?.scenes.length).toBe(2);
  });
});
