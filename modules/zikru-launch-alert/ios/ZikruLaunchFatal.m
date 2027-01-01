#import "ZikruLaunchFatal.h"
#import <React/RCTAssert.h>

void ZikruInstallFatalHandler(void (^handler)(NSString *message)) {
  RCTSetFatalHandler(^(NSError *error) {
    NSString *text = error.localizedDescription ?: @"RCTFatal";
    if (handler) handler(text);
  });
}
