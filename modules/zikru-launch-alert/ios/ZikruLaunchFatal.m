#import "ZikruLaunchFatal.h"
#import <React/RCTAssert.h>

static NSString *ZikruFormatFatal(NSError *error) {
  NSString *name = error.userInfo[@"RCTErrorName"] ?: error.domain ?: @"Error";
  NSString *message = error.localizedDescription ?: @"RCTFatal";
  NSMutableString *text = [NSMutableString stringWithFormat:@"%@: %@", name, message];
  id stack = error.userInfo[RCTJSStackTraceKey];
  if ([stack isKindOfClass:[NSArray class]]) {
    NSUInteger limit = MIN((NSUInteger)15, [(NSArray *)stack count]);
    for (NSUInteger i = 0; i < limit; i++) {
      id frame = stack[i];
      if ([frame isKindOfClass:[NSDictionary class]]) {
        NSString *method = frame[@"methodName"] ?: @"?";
        NSString *file = frame[@"file"] ?: @"";
        id line = frame[@"lineNumber"] ?: @"";
        id column = frame[@"column"] ?: @"";
        [text appendFormat:@"\n%@ @ %@:%@:%@", method, file, line, column];
      } else if ([frame isKindOfClass:[NSString class]]) {
        [text appendFormat:@"\n%@", frame];
      }
    }
  } else if ([stack isKindOfClass:[NSString class]] && [(NSString *)stack length] > 0) {
    [text appendFormat:@"\n%@", stack];
  }
  return text;
}

void ZikruInstallFatalHandler(void (^handler)(NSString *message)) {
  RCTSetFatalHandler(^(NSError *error) {
    NSString *text = ZikruFormatFatal(error);
    if (handler) handler(text);
  });
}
