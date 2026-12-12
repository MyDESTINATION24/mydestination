// Local Windows builds only. The C++ build of react-native-reanimated/worklets
// creates object files whose path embeds the full source path, e.g.
//   …/.cxx/RelWithDebInfo/<hash>/arm64-v8a/CMakeFiles/reanimated.dir/D_/projects/…/CSS/common/values/complex/X.cpp.o
// which passes Windows' 260-character limit and fails with "ninja: mkdir … No such file".
// Fix: put each library's CMake build folder at <drive>:\mdcx\<id> and let CMake
// hash object paths longer than 128 chars. No effect on macOS/Linux/EAS builds.
const { withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins');

const MARK = '// withWindowsShortNativePaths';
const SNIPPET = `
${MARK}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  subprojects { p ->
    def shorten = {
      def id = Integer.toHexString(p.name.hashCode()).take(6)
      p.android.externalNativeBuild.cmake.buildStagingDirectory = new File(rootDir.toPath().getRoot().toFile(), "mdcx/\${id}")
      p.android.defaultConfig.externalNativeBuild.cmake.arguments '-DCMAKE_OBJECT_PATH_MAX=128'
    }
    // libraries (reanimated, worklets…); the app module is configured in app/build.gradle below,
    // because the root project evaluates it before this block runs
    p.plugins.withId('com.android.library') { shorten() }
  }
}
`;

// The app module's own C++ (autolinked codegen for gesture-handler, screens, svg…).
const APP_SNIPPET = `
${MARK}
if (System.getProperty('os.name').toLowerCase().contains('windows')) {
  android {
    externalNativeBuild { cmake { buildStagingDirectory = new File(rootDir.toPath().getRoot().toFile(), 'mdcx/app') } }
    // 250, not 128: the codegen folders alone pass 128, and CMake only hashes a path when that gets it under the limit.
    defaultConfig { externalNativeBuild { cmake { arguments '-DCMAKE_OBJECT_PATH_MAX=250' } } }
  }
}
`;

module.exports = function withWindowsShortNativePaths(config) {
  config = withProjectBuildGradle(config, (cfg) => {
    if (cfg.modResults.language === 'groovy' && !cfg.modResults.contents.includes(MARK)) {
      cfg.modResults.contents += SNIPPET;
    }
    return cfg;
  });
  return withAppBuildGradle(config, (cfg) => {
    if (cfg.modResults.language === 'groovy' && !cfg.modResults.contents.includes(MARK)) {
      cfg.modResults.contents += APP_SNIPPET;
    }
    return cfg;
  });
};
