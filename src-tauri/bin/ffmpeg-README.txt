ffmpeg.exe — 재생할 수 없는 동영상(HEVC 등)을 H.264로 바꾸는 데만 쓴다.

FFmpeg n7.1.1 (LGPL 2.1 이상) https://github.com/FFmpeg/FFmpeg/tree/n7.1.1
OpenH264 v2.5.0 (BSD 2-Clause) https://github.com/cisco/openh264/tree/v2.5.0
HEVC는 그래픽카드(Direct3D 11)로 먼저 풀고, 안 되면 CPU로 푼다.
H.264 인코딩은 OpenH264를 먼저 쓰고, 실패하면 Windows 내장 인코더(Media Foundation)를 쓴다.

빌드(x86_64-w64-mingw32, 정적 링크):
configure --target-os=mingw32 --arch=x86_64 --cross-prefix=x86_64-w64-mingw32- --pkg-config=pkg-config --pkg-config-flags=--static
 --disable-everything --disable-autodetect --disable-doc --disable-ffplay --disable-ffprobe --disable-network --disable-debug
 --enable-static --disable-shared --enable-w32threads --enable-mediafoundation --enable-libopenh264
 --enable-d3d11va --enable-dxva2 --enable-hwaccel=hevc_d3d11va,hevc_d3d11va2,hevc_dxva2,h264_d3d11va,h264_d3d11va2,h264_dxva2
 --enable-protocol=file,pipe --enable-demuxer=mov,matroska,mpegts,avi,mpegps,m4v,hevc,h264 --enable-muxer=mp4
 --enable-decoder=hevc,h264,mpeg4,vp9,av1,aac,aac_latm,mp3,mp3float,alac,ac3,eac3,opus,vorbis,flac,pcm_s16le,pcm_s24le,pcm_s16be,pcm_f32le,pcm_mulaw,pcm_alaw,adpcm_ima_qt
 --enable-encoder=h264_mf,libopenh264,aac --enable-parser=hevc,h264,aac,ac3,opus,mpeg4video,vp9,av1,mpegaudio,flac
 --enable-bsf=h264_mp4toannexb,hevc_mp4toannexb,aac_adtstoasc,extract_extradata,h264_metadata
 --enable-filter=scale,format,aresample,aformat,transpose,hflip,vflip,null,anull,setsar,fps,hwdownload --enable-swscale --enable-swresample
 --extra-ldflags=-static
