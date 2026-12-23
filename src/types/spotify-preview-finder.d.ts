declare module "spotify-preview-finder" {
  type PreviewFinderTrack = {
    trackId: string;
    previewUrls: string[];
  };

  type PreviewFinderResult = {
    success: boolean;
    results: PreviewFinderTrack[];
    error?: string;
  };

  function spotifyPreviewFinder(
    songName: string,
    artistOrLimit?: string | number,
    limit?: number
  ): Promise<PreviewFinderResult>;

  export = spotifyPreviewFinder;
}
