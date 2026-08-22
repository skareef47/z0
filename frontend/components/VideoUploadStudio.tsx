"use client";

import { useState, useEffect, useRef } from "react";
import {
  UploadCloud,
  FileVideo,
  Play,
  Pause,
  Square,
  Sparkles,
  Download,
  FileText,
  FileCode,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Users,
  Eye,
  Activity,
  Layers,
  Flame,
  ShieldCheck,
  RefreshCw,
  XCircle,
} from "lucide-react";
import {
  uploadVideoFile,
  startVideoAnalysis,
  pauseVideoAnalysis,
  stopVideoAnalysis,
  fetchVideoStatus,
  fetchVideos,
  deleteVideoRecord,
  getVideoStreamUrl,
  getProcessedVideoDownloadUrl,
  getReportJsonDownloadUrl,
  getReportMdDownloadUrl,
} from "@/lib/api";
import { cn, extractErrorMessage } from "@/lib/utils";

interface VideoItem {
  id: number;
  video_id?: number;
  filename: string;
  original_name: string;
  file_size_mb: number;
  status: string;
  duration_seconds: number;
  resolution: string;
  fps: number;
  total_frames: number;
  processed_frames: number;
  processing_fps: number;
  peak_people: number;
  average_people: number;
  unique_tracks: number;
  confirmed_falls: number;
  total_alerts: number;
  peak_density: string;
  overall_risk: string;
  uploaded_at: string;
  completed_at?: string;
  has_processed_video: boolean;
  has_report_json: boolean;
  has_report_md: boolean;
}

function getNumericId(video: any): number | null {
  if (!video) return null;
  const rawId = video.id !== undefined && video.id !== null ? video.id : video.video_id;
  if (rawId === undefined || rawId === null || rawId === "") return null;
  const num = Number(rawId);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export function VideoUploadStudio() {
  const [videos, setVideos] = useState<VideoItem[]>([]);
  const [selectedVideo, setSelectedVideo] = useState<VideoItem | null>(null);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  // Active Job Status
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [processingProgress, setProcessingProgress] = useState<number>(0);
  const [currentFrame, setCurrentFrame] = useState<number>(0);
  const [totalFrames, setTotalFrames] = useState<number>(0);
  const [aiFps, setAiFps] = useState<number>(0);
  const [elapsedTime, setElapsedTime] = useState<number>(0);
  const [remainingTime, setRemainingTime] = useState<number>(0);
  const [jobStatus, setJobStatus] = useState<string>("IDLE");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const statusPollRef = useRef<NodeJS.Timeout | null>(null);

  const loadVideos = async () => {
    try {
      const list = await fetchVideos();
      const normalizedList: VideoItem[] = (list || []).map((v: any) => {
        const vid = getNumericId(v) ?? 0;
        return {
          ...v,
          id: vid,
          video_id: vid,
        };
      });
      setVideos(normalizedList);
      setSelectedVideo((prev) => {
        if (!prev) return normalizedList.length > 0 ? normalizedList[0] : null;
        const prevId = getNumericId(prev);
        if (!prevId) return normalizedList.length > 0 ? normalizedList[0] : null;
        const matched = normalizedList.find((v: any) => v.id === prevId);
        return matched || prev;
      });
    } catch (e) {
      console.warn("Could not load videos:", e);
    }
  };

  useEffect(() => {
    loadVideos();
  }, []);

  // Poll video status during active processing
  useEffect(() => {
    const validId = getNumericId(selectedVideo);

    if (validId && (jobStatus === "PROCESSING" || isProcessing)) {
      statusPollRef.current = setInterval(async () => {
        try {
          if (!validId) return;
          const st = await fetchVideoStatus(validId);
          setJobStatus(st.status);
          setProcessingProgress(st.progress_percentage || 0);
          setCurrentFrame(st.processed_frames || 0);
          setTotalFrames(st.total_frames || 0);
          setAiFps(st.processing_fps || 0);
          setElapsedTime(st.elapsed_time || 0);
          setRemainingTime(st.estimated_remaining_time || 0);

          if (st.status === "COMPLETED" || st.status === "FAILED" || st.status === "STOPPED") {
            setIsProcessing(false);
            if (statusPollRef.current) clearInterval(statusPollRef.current);
            loadVideos();
          }

          if (st.status === "FAILED") {
            setUploadError(extractErrorMessage(st.error_message, "AI analysis failed during frame inference."));
            setUploadSuccess(null);
          }
        } catch (err) {
          console.warn("Status poll error:", err);
        }
      }, 1000);
    } else {
      if (statusPollRef.current) clearInterval(statusPollRef.current);
    }

    return () => {
      if (statusPollRef.current) clearInterval(statusPollRef.current);
    };
  }, [selectedVideo?.id, selectedVideo?.video_id, jobStatus, isProcessing]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Clear stale errors and success messages immediately
    setUploadError(null);
    setUploadSuccess(null);

    // Validate Extension
    const ext = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
    if (ext !== ".mp4") {
      setUploadError(`Unsupported file format "${ext}". Only standard .mp4 video files are accepted.`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Validate Size (500MB max)
    if (file.size > 500 * 1024 * 1024) {
      setUploadError("File exceeds the 500MB maximum size limit.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      const res = await uploadVideoFile(file, (pct) => setUploadProgress(pct));
      // Set success and ensure error is completely cleared
      setUploadError(null);
      setUploadSuccess(`Video "${file.name}" uploaded successfully!`);
      const numericId = getNumericId(res);
      const normalizedUploadedVideo: VideoItem = {
        ...res,
        id: numericId ?? 0,
        video_id: numericId ?? 0,
        processed_frames: res.processed_frames ?? 0,
        processing_fps: res.processing_fps ?? 0,
        peak_people: res.peak_people ?? 0,
        average_people: res.average_people ?? 0,
        unique_tracks: res.unique_tracks ?? 0,
        confirmed_falls: res.confirmed_falls ?? 0,
        total_alerts: res.total_alerts ?? 0,
        peak_density: res.peak_density ?? "NORMAL",
        overall_risk: res.overall_risk ?? "SAFE",
        has_processed_video: Boolean(res.has_processed_video),
        has_report_json: Boolean(res.has_report_json),
        has_report_md: Boolean(res.has_report_md),
        uploaded_at: res.uploaded_at ?? new Date().toISOString(),
      };
      await loadVideos();
      setSelectedVideo(normalizedUploadedVideo);
      setJobStatus("UPLOADED");
    } catch (err: any) {
      setUploadSuccess(null);
      setUploadError(extractErrorMessage(err, "Failed to upload video"));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleStartAnalysis = async () => {
    const validId = getNumericId(selectedVideo);
    if (!validId) {
      setUploadError("Video ID is not available yet. Please wait for upload processing to finish.");
      return;
    }
    setUploadError(null);
    setUploadSuccess(null);
    try {
      setIsProcessing(true);
      setJobStatus("PROCESSING");
      setProcessingProgress(0);
      setCurrentFrame(0);
      await startVideoAnalysis(validId);
    } catch (err: any) {
      setUploadSuccess(null);
      setUploadError(extractErrorMessage(err, "Failed to start AI analysis"));
      setIsProcessing(false);
      setJobStatus("FAILED");
    }
  };

  const handlePauseAnalysis = async () => {
    const validId = getNumericId(selectedVideo);
    if (!validId) return;
    try {
      const res = await pauseVideoAnalysis(validId);
      setJobStatus(res.status);
    } catch (err) {
      setUploadError(extractErrorMessage(err, "Failed to pause AI analysis"));
    }
  };

  const handleStopAnalysis = async () => {
    const validId = getNumericId(selectedVideo);
    if (!validId) return;
    try {
      await stopVideoAnalysis(validId);
      setIsProcessing(false);
      setJobStatus("STOPPED");
      await loadVideos();
    } catch (err) {
      setUploadError(extractErrorMessage(err, "Failed to stop AI analysis"));
    }
  };

  const handleDelete = async (videoId: any, e: React.MouseEvent) => {
    e.stopPropagation();
    const validId = typeof videoId === "number" ? videoId : getNumericId({ id: videoId });
    if (!validId) return;
    if (!confirm("Are you sure you want to delete this video analysis record?")) return;
    try {
      await deleteVideoRecord(validId);
      if (selectedVideo?.id === validId) {
        setSelectedVideo(null);
      }
      await loadVideos();
    } catch (err) {
      setUploadError(extractErrorMessage(err, "Failed to delete video record"));
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Header & Live AI Mode Notice */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 rounded-xl bg-slate-900/60 border border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2.5 w-2.5 rounded-full bg-cyan-400 animate-pulse" />
            <h2 className="text-lg font-bold text-slate-100 tracking-wide">
              VIDEO UPLOAD & REAL AI ANALYSIS STUDIO
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Upload MP4 video files to execute real YOLOv8m detection, ByteTrack tracking, 17-point pose estimation, and temporal fall analysis.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 text-xs font-mono font-semibold rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
            MODE: LIVE AI (REAL INFERENCE)
          </span>
        </div>
      </div>

      {/* 2. Upload Dropzone Card */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 p-6 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-200 uppercase tracking-wider mb-2 flex items-center gap-2">
              <UploadCloud className="w-4 h-4 text-cyan-400" />
              Upload Video
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              Select an MP4 surveillance video from your computer to run the full AI safety pipeline.
            </p>

            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".mp4"
              className="hidden"
            />

            <div
              onClick={() => !isUploading && fileInputRef.current?.click()}
              className={cn(
                "border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center min-h-[160px]",
                isUploading
                  ? "border-cyan-500/50 bg-cyan-500/5"
                  : "border-slate-700 hover:border-cyan-500/80 hover:bg-slate-800/40 bg-slate-950/40"
              )}
            >
              {isUploading ? (
                <div className="w-full space-y-3">
                  <RefreshCw className="w-8 h-8 text-cyan-400 animate-spin mx-auto" />
                  <p className="text-xs font-mono text-cyan-300">
                    Uploading video... {uploadProgress}%
                  </p>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 transition-all duration-150"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              ) : (
                <>
                  <UploadCloud className="w-10 h-10 text-cyan-400/80 mb-2" />
                  <p className="text-xs font-medium text-slate-200">
                    Click to browse or drop MP4 here
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1 font-mono">
                    Supported: .mp4 (Max: 500 MB)
                  </p>
                </>
              )}
            </div>

            {/* Error Message */}
            {uploadError && (
              <div className="mt-4 p-3 rounded-lg bg-red-500/10 border border-red-500/30 flex items-start gap-2 text-red-400 text-xs">
                <XCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span className="font-mono">{extractErrorMessage(uploadError)}</span>
              </div>
            )}

            {/* Success Message */}
            {uploadSuccess && (
              <div className="mt-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2 text-emerald-400 text-xs">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{uploadSuccess}</span>
              </div>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-800 text-[11px] text-slate-500 font-mono space-y-1">
            <div>Detector: YOLOv8m (Conf: 0.35, 640px)</div>
            <div>Pose: YOLOv8m-Pose (17 COCO Keypoints)</div>
            <div>Fall Engine: 15-Frame Temporal Heuristic</div>
          </div>
        </div>

        {/* 3. Selected Video Controls & Progress */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
          {selectedVideo ? (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-slate-100 flex items-center gap-2">
                    <FileVideo className="w-5 h-5 text-cyan-400" />
                    {selectedVideo.original_name}
                  </h3>
                  <p className="text-xs text-slate-400 font-mono mt-0.5">
                    {selectedVideo.resolution} • {selectedVideo.fps} FPS • {selectedVideo.total_frames} Frames • {selectedVideo.duration_seconds}s • {selectedVideo.file_size_mb} MB
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "px-2.5 py-1 text-[11px] font-mono font-bold rounded-md uppercase border",
                      selectedVideo.status === "COMPLETED"
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                        : selectedVideo.status === "PROCESSING" || isProcessing
                        ? "bg-amber-500/10 text-amber-400 border-amber-500/30 animate-pulse"
                        : selectedVideo.status === "STOPPED"
                        ? "bg-slate-700/20 text-slate-400 border-slate-700"
                        : selectedVideo.status === "FAILED"
                        ? "bg-red-500/10 text-red-400 border-red-500/30"
                        : "bg-blue-500/10 text-blue-400 border-blue-500/30"
                    )}
                  >
                    {isProcessing ? "PROCESSING" : selectedVideo.status}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  onClick={handleStartAnalysis}
                  disabled={isProcessing}
                  className={cn(
                    "px-4 py-2 rounded-xl text-xs font-semibold font-mono flex items-center gap-2 transition-all shadow-lg",
                    isProcessing
                      ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                      : "bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold shadow-cyan-500/20"
                  )}
                >
                  <Sparkles className="w-4 h-4" />
                  {selectedVideo.status === "COMPLETED" ? "RE-RUN AI ANALYSIS" : "START AI ANALYSIS"}
                </button>

                {isProcessing && (
                  <>
                    <button
                      onClick={handlePauseAnalysis}
                      className="px-3 py-2 rounded-xl text-xs font-mono font-medium bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20 flex items-center gap-1.5"
                    >
                      <Pause className="w-3.5 h-3.5" />
                      {jobStatus === "PAUSED" ? "RESUME" : "PAUSE"}
                    </button>
                    <button
                      onClick={handleStopAnalysis}
                      className="px-3 py-2 rounded-xl text-xs font-mono font-medium bg-red-500/10 text-red-300 border border-red-500/30 hover:bg-red-500/20 flex items-center gap-1.5"
                    >
                      <Square className="w-3.5 h-3.5" />
                      STOP
                    </button>
                  </>
                )}
              </div>

              {/* Processing Progress Dashboard */}
              {(isProcessing || jobStatus === "PROCESSING" || selectedVideo.status === "PROCESSING") && (
                <div className="mt-4 p-4 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
                  <div className="flex justify-between items-center text-xs font-mono">
                    <span className="text-cyan-400 font-semibold flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      PROCESSING FRAME: {currentFrame} / {totalFrames || selectedVideo.total_frames}
                    </span>
                    <span className="text-slate-300 font-bold">{processingProgress}%</span>
                  </div>

                  <div className="w-full h-2.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-400 via-blue-500 to-emerald-400 transition-all duration-200"
                      style={{ width: `${processingProgress}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 text-[11px] font-mono text-slate-400">
                    <div>Speed: <span className="text-cyan-300 font-semibold">{aiFps} FPS</span></div>
                    <div>Elapsed: <span className="text-slate-200">{elapsedTime}s</span></div>
                    <div>Est. Left: <span className="text-slate-200">{remainingTime}s</span></div>
                    <div>Engine: <span className="text-emerald-400">LIVE_AI</span></div>
                  </div>
                </div>
              )}

              {/* Downloads Bar when Completed */}
              {selectedVideo.status === "COMPLETED" && (
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-800">
                  <a
                    href={getProcessedVideoDownloadUrl(selectedVideo.id)}
                    download
                    className="px-3 py-1.5 rounded-lg text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-cyan-400" />
                    DOWNLOAD PROCESSED VIDEO
                  </a>
                  <a
                    href={getReportJsonDownloadUrl(selectedVideo.id)}
                    download
                    className="px-3 py-1.5 rounded-lg text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-colors"
                  >
                    <FileCode className="w-3.5 h-3.5 text-amber-400" />
                    JSON REPORT
                  </a>
                  <a
                    href={getReportMdDownloadUrl(selectedVideo.id)}
                    download
                    className="px-3 py-1.5 rounded-lg text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 transition-colors"
                  >
                    <FileText className="w-3.5 h-3.5 text-emerald-400" />
                    MARKDOWN REPORT
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-8 text-slate-500">
              <FileVideo className="w-12 h-12 mb-2 stroke-[1.5]" />
              <p className="text-xs font-mono">No video selected. Upload or choose a video below to begin.</p>
            </div>
          )}
        </div>
      </div>

      {/* 4. Side-by-Side Video Players & Analytics (When Video is Selected) */}
      {selectedVideo && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Original Video Player */}
            <div className="rounded-2xl p-4 bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-slate-300 pb-2 border-b border-slate-800">
                <span className="font-semibold text-slate-200">1. ORIGINAL SOURCE VIDEO</span>
                <span className="text-slate-400">{selectedVideo.resolution}</span>
              </div>
              <div className="relative aspect-video rounded-xl bg-slate-950 overflow-hidden border border-slate-800/80">
                <video
                  src={getVideoStreamUrl(selectedVideo.id, "original")}
                  controls
                  className="w-full h-full object-contain"
                />
              </div>
            </div>

            {/* Right: Processed Video Player */}
            <div className="rounded-2xl p-4 bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-mono text-slate-300 pb-2 border-b border-slate-800">
                <span className="font-semibold text-cyan-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  2. ANNOTATED AI DETECTION VIDEO
                </span>
                <span className="text-emerald-400 font-bold">
                  {selectedVideo.status === "COMPLETED" ? "READY" : "PROCESSING / PENDING"}
                </span>
              </div>
              <div className="relative aspect-video rounded-xl bg-slate-950 overflow-hidden border border-slate-800/80 flex items-center justify-center">
                {selectedVideo.status === "COMPLETED" ? (
                  <video
                    src={getVideoStreamUrl(selectedVideo.id, "processed")}
                    controls
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center p-6 text-slate-500 font-mono text-xs space-y-2">
                    <RefreshCw className={cn("w-8 h-8 mx-auto", isProcessing && "animate-spin text-cyan-400")} />
                    <p>
                      {isProcessing
                        ? "Rendering AI overlays, ByteTrack boxes, and skeletons..."
                        : "Click 'Start AI Analysis' to generate the annotated video."}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 5. Complete Analytics Summary Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
              <div className="text-[11px] font-mono text-slate-400">Peak Occupancy</div>
              <div className="text-xl font-bold text-slate-100 mt-1">{selectedVideo.peak_people || 0}</div>
              <div className="text-[10px] text-slate-500 font-mono">Max People</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
              <div className="text-[11px] font-mono text-slate-400">Avg Occupancy</div>
              <div className="text-xl font-bold text-cyan-400 mt-1">{selectedVideo.average_people || 0}</div>
              <div className="text-[10px] text-slate-500 font-mono">People / Frame</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
              <div className="text-[11px] font-mono text-slate-400">Unique Tracks</div>
              <div className="text-xl font-bold text-blue-400 mt-1">{selectedVideo.unique_tracks || 0}</div>
              <div className="text-[10px] text-slate-500 font-mono">ByteTrack IDs</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
              <div className="text-[11px] font-mono text-slate-400">Confirmed Falls</div>
              <div className="text-xl font-bold text-red-400 mt-1">{selectedVideo.confirmed_falls || 0}</div>
              <div className="text-[10px] text-slate-500 font-mono">15f Heuristic</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
              <div className="text-[11px] font-mono text-slate-400">Total Alerts</div>
              <div className="text-xl font-bold text-amber-400 mt-1">{selectedVideo.total_alerts || 0}</div>
              <div className="text-[10px] text-slate-500 font-mono">15s Debounced</div>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
              <div className="text-[11px] font-mono text-slate-400">AI Speed</div>
              <div className="text-xl font-bold text-emerald-400 mt-1">{selectedVideo.processing_fps || 0}</div>
              <div className="text-[10px] text-slate-500 font-mono">Measured FPS</div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Video History Table */}
      <div className="rounded-2xl p-6 bg-slate-900/80 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-200 uppercase tracking-wider flex items-center gap-2">
            <Layers className="w-4 h-4 text-cyan-400" />
            Uploaded Video Analysis History
          </h3>
          <button
            onClick={loadVideos}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono flex items-center gap-1"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
        </div>

        {videos.length === 0 ? (
          <div className="text-center py-8 text-slate-500 text-xs font-mono">
            No videos uploaded yet. Use the upload card above to analyze your first surveillance video.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="border-b border-slate-800 text-slate-400 text-[11px]">
                <tr>
                  <th className="py-2.5 px-3">Video File</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Duration</th>
                  <th className="py-2.5 px-3">Peak People</th>
                  <th className="py-2.5 px-3">Falls</th>
                  <th className="py-2.5 px-3">Risk</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {videos.map((vid) => {
                  const isSelected = selectedVideo?.id === vid.id;
                  return (
                    <tr
                      key={vid.id}
                      onClick={() => setSelectedVideo(vid)}
                      className={cn(
                        "hover:bg-slate-800/40 cursor-pointer transition-colors",
                        isSelected && "bg-cyan-500/5 font-semibold"
                      )}
                    >
                      <td className="py-3 px-3 text-slate-200 flex items-center gap-2">
                        <FileVideo className="w-4 h-4 text-cyan-400 shrink-0" />
                        <span className="truncate max-w-[200px]">{vid.original_name}</span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={cn(
                            "px-2 py-0.5 rounded text-[10px] uppercase font-bold border",
                            vid.status === "COMPLETED"
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                              : vid.status === "PROCESSING"
                              ? "bg-amber-500/10 text-amber-400 border-amber-500/30 animate-pulse"
                              : "bg-slate-700/20 text-slate-400 border-slate-700"
                          )}
                        >
                          {vid.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-400">{vid.duration_seconds}s</td>
                      <td className="py-3 px-3 text-slate-200">{vid.peak_people || 0}</td>
                      <td className="py-3 px-3 text-red-400">{vid.confirmed_falls || 0}</td>
                      <td className="py-3 px-3 text-slate-300">{vid.overall_risk || "SAFE"}</td>
                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => setSelectedVideo(vid)}
                            className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-400"
                            title="View Analysis"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {vid.has_processed_video && (
                            <a
                              href={getProcessedVideoDownloadUrl(vid.id)}
                              download
                              onClick={(e) => e.stopPropagation()}
                              className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-emerald-400"
                              title="Download Annotated Video"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </a>
                          )}
                          <button
                            onClick={(e) => handleDelete(vid.id, e)}
                            className="p-1 rounded bg-slate-800 hover:bg-red-500/20 text-slate-400 hover:text-red-400"
                            title="Delete Video"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
