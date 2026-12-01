// Local Windows builds only. The C++ build of react-native-reanimated/worklets
// creates object files whose path embeds the full source path, e.g.
//   …/.cxx/RelWithDebInfo/<hash>/arm64-v8a/CMakeFiles/reanimated.dir/D_/projects/…/CSS/common/values/complex/X.cpp.o
// which passes Windows' 260-character limit and fails with "ninja: mkdir … No such file".
// Fix: put each library's CMake build folder at <drive>:\mdcx\<id> and let CMake
// hash object paths longer than 128 chars. No effect on macOS/Linux/EAS builds.
const { withProjectBuildGradle } = require('expo/config-plugins');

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
    // libraries (reanimated, worklets…) and the app module (codegen for gesture-handler, screens, svg…)
    p.plugins.withId('com.android.library') { shorten() }
    p.plugins.withId('com.android.application') { shorten() }
  }
}
`;

module.exports = function withWindowsShortNativePaths(config) {
  return withProjectBuildGradle(config, (cfg) => {
    if (cfg.modResults.language === 'groovy' && !cfg.modResults.contents.includes(MARK)) {
      cfg.modResults.contents += SNIPPET;
    }
    return cfg;
  });
};
