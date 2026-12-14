export async function onRequest(context) {
  const url = new URL(context.request.url);
  const path = url.pathname;
  const action = (url.searchParams.get("action") || "").toLowerCase();

  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, max-age=60"
  };

  // Direct stream redirects (100% open-source / Creative Commons sample streams)
  const redirects = {
    "/demo/live/demo/demo/101.m3u8": "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    "/demo/live/demo/demo/101.ts": "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
    "/demo/live/demo/demo/102.m3u8": "https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8",
    "/demo/live/demo/demo/102.ts": "https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8",
    "/demo/movie/demo/demo/201.mp4": "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
    "/demo/movie/demo/demo/202.mp4": "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4",
    "/demo/series/demo/demo/301.mp4": "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
    "/demo/series/demo/demo/302.mp4": "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4",
    "/demo/series/demo/demo/303.mp4": "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
    "/demo/series/demo/demo/304.mp4": "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4"
  };

  if (redirects[path]) {
    return Response.redirect(redirects[path], 302);
  }

  // Handle player_api.php actions
  if (path.endsWith("/player_api.php") || path.endsWith("/demo") || path.endsWith("/demo/")) {
    if (action === "get_live_categories") {
      return new Response(JSON.stringify([
        { category_id: "1", category_name: "قنوات تجريبية (Demo Live)", parent_id: 0 }
      ]), { headers: cors });
    }
    if (action === "get_live_streams") {
      return new Response(JSON.stringify([
        { num: 1, name: "Alammna Demo Live 1 (HD)", stream_type: "live", stream_id: 101, stream_icon: "", category_id: "1" },
        { num: 2, name: "Alammna Demo Live 2 (HD)", stream_type: "live", stream_id: 102, stream_icon: "", category_id: "1" }
      ]), { headers: cors });
    }
    if (action === "get_vod_categories") {
      return new Response(JSON.stringify([
        { category_id: "10", category_name: "أفلام مفتوحة المصدر (Open Movies)", parent_id: 0 }
      ]), { headers: cors });
    }
    if (action === "get_vod_streams") {
      return new Response(JSON.stringify([
        {
          num: 1,
          name: "Big Buck Bunny (Open Movie)",
          stream_type: "movie",
          stream_id: 201,
          stream_icon: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/BigBuckBunny.jpg",
          rating: "8.5",
          rating_5based: 4.3,
          category_id: "10",
          container_extension: "mp4"
        },
        {
          num: 2,
          name: "Sintel (Open Movie)",
          stream_type: "movie",
          stream_id: 202,
          stream_icon: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/Sintel.jpg",
          rating: "8.8",
          rating_5based: 4.4,
          category_id: "10",
          container_extension: "mp4"
        }
      ]), { headers: cors });
    }
    if (action === "get_vod_info") {
      const vodId = url.searchParams.get("vod_id") || "201";
      const isSecond = vodId === "202";
      return new Response(JSON.stringify({
        info: {
          movie_image: isSecond
            ? "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/Sintel.jpg"
            : "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/BigBuckBunny.jpg",
          plot: isSecond
            ? "Sintel is an independently produced open-source short animated film by the Blender Foundation (Creative Commons)."
            : "Big Buck Bunny is a classic open-source animated short film by the Blender Foundation (Creative Commons).",
          genre: "Animation / Open Source",
          releasedate: isSecond ? "2010" : "2008",
          duration: isSecond ? "00:14:48" : "00:09:56",
          rating: isSecond ? "8.8" : "8.5"
        },
        movie_data: {
          stream_id: isSecond ? 202 : 201,
          name: isSecond ? "Sintel (Open Movie)" : "Big Buck Bunny (Open Movie)",
          container_extension: "mp4"
        }
      }), { headers: cors });
    }
    if (action === "get_series_categories") {
      return new Response(JSON.stringify([
        { category_id: "20", category_name: "سلاسل تجريبية (Open Shorts)", parent_id: 0 }
      ]), { headers: cors });
    }
    if (action === "get_series") {
      return new Response(JSON.stringify([
        {
          num: 1,
          name: "Blender Open Shorts",
          series_id: 3001,
          cover: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ElephantsDream.jpg",
          plot: "Open-source animated short collection by Blender Foundation (Creative Commons).",
          genre: "Animation / Demo",
          releaseDate: "2012",
          rating: "8.6",
          category_id: "20"
        },
        {
          num: 2,
          name: "HD Video Samples Series",
          series_id: 3002,
          cover: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ForBiggerBlazes.jpg",
          plot: "Open HD sample clips for testing playback and offline downloads.",
          genre: "Samples / Demo",
          releaseDate: "2024",
          rating: "8.2",
          category_id: "20"
        }
      ]), { headers: cors });
    }
    if (action === "get_series_info") {
      const sid = url.searchParams.get("series_id") || "3001";
      const isSecond = sid === "3002";
      const eps = isSecond
        ? [
            { id: "303", episode_num: 1, title: "Episode 1 - Sample Clip A", container_extension: "mp4", info: { duration: "00:00:15", plot: "Open HD sample clip A." } },
            { id: "304", episode_num: 2, title: "Episode 2 - Sample Clip B", container_extension: "mp4", info: { duration: "00:00:15", plot: "Open HD sample clip B." } }
          ]
        : [
            { id: "301", episode_num: 1, title: "Episode 1 - Elephants Dream", container_extension: "mp4", info: { duration: "00:10:53", plot: "Blender Foundation open-source short." } },
            { id: "302", episode_num: 2, title: "Episode 2 - Tears of Steel", container_extension: "mp4", info: { duration: "00:12:14", plot: "Blender Foundation open-source sci-fi short." } }
          ];
      return new Response(JSON.stringify({
        seasons: [{ season_number: 1, name: "Season 1", episode_count: eps.length }],
        info: {
          name: isSecond ? "HD Video Samples Series" : "Blender Open Shorts",
          cover: isSecond
            ? "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ForBiggerBlazes.jpg"
            : "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/ElephantsDream.jpg",
          plot: isSecond ? "Open HD sample clips for testing." : "Open-source animated shorts by Blender Foundation.",
          genre: "Open Source / Demo",
          rating: isSecond ? "8.2" : "8.6"
        },
        episodes: { "1": eps }
      }), { headers: cors });
    }

    // Default Xtream auth response
    return new Response(JSON.stringify({
      user_info: {
        username: "demo",
        password: "demo",
        status: "Active",
        exp_date: null,
        is_trial: "0",
        active_cons: "0",
        max_connections: "100"
      },
      server_info: {
        url: "alammna.us.ci",
        port: "443",
        https_port: "443",
        server_protocol: "https"
      }
    }), { headers: cors });
  }

  return new Response("Not Found", { status: 404 });
}
