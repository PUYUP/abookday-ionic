import { CoverDbService } from './cover-db.service';

describe('CoverDbService', () => {
  const id = 'spec-cover';
  const blob = new Blob(['x'], { type: 'image/png' });
  let service: CoverDbService;

  beforeEach(() => service = new CoverDbService());
  afterEach(() => service.deleteCover(id));

  it('reuses one URL per cover until the cover is replaced', async () => {
    await service.saveCover(id, blob);
    const [first, second] = await Promise.all([service.getCoverWithFallback(id), service.getCoverWithFallback(id)]);
    expect(first).toMatch(/^blob:/);
    expect(second).toBe(first);

    await service.saveCover(id, blob);
    expect(await service.getCoverWithFallback(id)).not.toBe(first);
  });

  it('downloads a missing cover once', async () => {
    const fetchSpy = spyOn(window, 'fetch').and.resolveTo(new Response(blob));
    const url = await service.getCoverWithFallback(id, 'https://example.test/a.png');
    expect(url).toMatch(/^blob:/);
    expect(await service.getCoverWithFallback(id, 'https://example.test/a.png')).toBe(url);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  it('retries after a failed download instead of storing the error', async () => {
    const remote = 'https://example.test/a.png';
    const fetchSpy = spyOn(window, 'fetch').and.resolveTo(new Response('missing', { status: 404 }));
    expect(await service.getCoverWithFallback(id, remote)).toBe(remote);
    expect(await service.getCover(id)).toBeUndefined();

    fetchSpy.and.resolveTo(new Response(blob));
    expect(await service.getCoverWithFallback(id, remote)).toMatch(/^blob:/);
  });
});
